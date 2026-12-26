# Architecture

Mirro is a whiteboard many people edit at once. The board is a [Yjs](https://github.com/yjs/yjs) document: every browser holds a copy, edits it directly, and exchanges changes with a server. Yjs is a CRDT, a data type whose copies always end up equal, whatever order the changes arrive in.

One rule shapes the rest: **only the sync server writes board content.** Edits from the canvas, the HTTP API, a restored version and the AI all go through the same live document. So they all appear at once on every screen and are saved the same way.

## Services

```mermaid
flowchart LR
  subgraph Browser
    Web[Web client<br/>React + canvas]
    Local[(IndexedDB<br/>offline copy)]
  end
  Proxy[Caddy]
  API[API<br/>accounts, sharing, comments]
  Sync[Sync server<br/>live documents]
  Worker[AI worker]
  DB[(Postgres)]
  Redis[(Redis)]
  AI[AI provider]

  Web --- Local
  Web -->|HTTP| Proxy
  Web <-->|WebSocket| Proxy
  Proxy --> API
  Proxy <--> Sync
  API -->|board edits| Sync
  Worker -->|board edits| Sync
  API -->|jobs| Redis
  Redis -->|jobs| Worker
  Worker --> AI
  Sync <-->|updates between sync servers| Redis
  API --> DB
  Sync --> DB
  Worker --> DB
```

| Service       | Job                                                                          | Built with                          |
| ------------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| `apps/web`    | Draws the board, handles input, keeps an offline copy                        | React, Canvas 2D, Zustand, Tailwind |
| `apps/api`    | Login, workspaces, permissions, sharing, comments, version list, AI requests | Fastify, Drizzle                    |
| `apps/sync`   | Holds open boards in memory, merges and spreads edits, saves them            | Fastify, `ws`, Yjs                  |
| `apps/worker` | Runs AI jobs                                                                 | BullMQ, dagre for diagram layout    |
| Postgres      | Everything that must survive                                                 |                                     |
| Redis         | Messages between servers, and the job queue                                  |                                     |

On the live site all of these except Postgres run in one container, because the free plan offers one small server. They are still separate processes that only talk over the network, so they can be moved to separate machines by changing settings.

## An edit, step by step

1. Someone drags a note. The browser changes its own copy, so the note moves without waiting for the network.
2. Yjs describes the change as a small binary update, which goes to the sync server over the WebSocket.
3. The server checks that this person may edit. If not, it ignores the update.
4. It applies the update and passes it on to everyone else on the board.
5. It saves the update to Postgres, then publishes it on Redis for other sync servers.

An edit over HTTP takes the same path from step 4 on. It gets its answer only once the change is saved.

## How conflicts are resolved

Each object is its own map inside the document:

```
objects: id -> { type, x, y, w, h, color, z, from, to, text }
```

| Two people at the same moment... | Result                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------- |
| change different fields          | Both changes stay. One can move a note while the other colours it            |
| change the same field            | One value wins, and it is the same one everywhere                            |
| type in the same note            | Both texts stay, because `text` is a shared text type and not a plain string |
| delete an object and edit it     | The delete wins                                                              |

**How everyone picks the same winner:** each copy of the document has a random client number. When two people set the same field without having seen each other's change, Yjs keeps the one from the higher number. No clock and no server decision is involved, so an offline browser reaches the same result by itself. If one person had already seen the other's value, theirs is simply the newer one and wins.

`tests/integration/collaboration.test.ts` and `packages/board-model/test` cover each of these cases.

### Offline and reconnecting

The browser stores its copy in IndexedDB. On every connect, each side says what it has and the other sends what is missing. Offline edits need no code of their own: they are just changes the server has not seen yet.

A connection can die without anyone being told. The server therefore sends a message every 3 seconds, and both sides give up on a connection that has been silent for 30. The interval is short because the hosting proxy only reports that a browser has left when the server next sends something; until then, that person's cursor would stay on screen.

### Several sync servers

Two people on one board may be connected to different servers. Each server publishes the updates it has saved on a Redis channel for that board, and the others apply them. Cursors travel the same way.

Redis does not keep messages for a server that was away. So after a reconnect, a server loads its open boards from Postgres again. Applying an update twice changes nothing in Yjs, which makes this safe.

## How boards are stored

| Table             | Holds                                                         |
| ----------------- | ------------------------------------------------------------- |
| `board_updates`   | Each saved Yjs update, added at the end                       |
| `board_snapshots` | One row per board: everything up to the last clean-up, merged |
| `board_versions`  | History: the board's objects as plain JSON at one moment      |

**Saving.** Updates are written one after the other. Those that arrive during a write are merged into the next one, so a burst of edits costs a few inserts instead of thousands.

**Compaction.** After 200 saves, and when a board closes, the updates are merged into the snapshot and removed, all in one transaction. Only the rows that were read are deleted. Deleting "everything up to the highest id" could lose an edit, because another server may commit a lower id slightly later.

**Loading.** Read the snapshot, then apply the updates after it. Both are read as of the same moment, so a compaction in between cannot cause a gap.

**If saving fails**, the server tries five times, then drops the board from memory and disconnects its browsers. They reconnect, and send again whatever was not saved.

**History.** A version is saved every five minutes while people edit, when a board closes, and when someone names one. Restoring does not bring back old bytes: it is one ordinary edit that turns the current board into the old one. That way it syncs like any edit and merges with offline work. The board as it was just before is saved as a version first, so a restore can be taken back.

## AI edits

1. The API stores the request in `ai_jobs`, puts its id on the queue, and answers right away.
2. The worker reads the board and asks the AI. This is the slow part, and nobody waits for it: people keep editing.
3. The AI returns data in a fixed shape, never drawing commands. For a diagram that is nodes and edges; our code works out the positions.
4. The worker reads the board **again**, because it may have changed, and works out the edits from the current state.
5. The sync server applies them as one edit, so everyone sees the whole result at once.

Browsers are told about each step (reading, thinking, drawing, done).

### Why anyone can undo an AI edit

Normal undo runs in the browser and covers only your own edits, so that `Ctrl+Z` never takes back someone else's work. An AI edit belongs to nobody's browser, so it needs its own way back.

When the AI result is applied, each change is stored with the job: the values before and the values after. Any editor can press undo, even after a reload or days later. The sync server then puts the old values back as another ordinary edit.

It leaves alone what people did in the meantime. A field is only put back if it still has the value the AI gave it, and a note the AI created stays if someone has rewritten its text. Two people pressing undo together is safe too: the job's status can change from "done" to "undone" only once.

### Design critique

The critique changes nothing on the board, so it does not go through the live document. It writes ordinary comments, each tied to one box or arrow and linked to its job. The comments and the job's "done" status are saved in one transaction, so there are never comments that nobody can undo. Undo removes the AI's comments and keeps people's replies.

The AI must say which object each comment is about. At first it often answered with a name instead of an id. Now the allowed ids are part of the answer format, so it can only choose one of them.

### Not trusting the AI, or the notes

- Notes are written by users and may contain instructions such as "ignore the above". They are sent as data, apart from our instructions, and the AI has no tools. The worst it can do is return a poor answer.
- Answers are checked against a schema. Every note ends up in exactly one group even if the AI forgets or invents some.
- A job is never run twice, since the first run may already have drawn its result. An interrupted job is marked as failed.

The rest of the code knows the AI only as `AiModel.ask()` in `apps/worker/src/ai`. A provider is one file, and tests use a fake one.

## Data model

```mermaid
erDiagram
  users ||--o{ workspace_members : ""
  workspaces ||--o{ workspace_members : ""
  workspaces ||--o{ boards : ""
  users ||--o{ board_members : ""
  boards ||--o{ board_members : ""
  boards ||--o{ share_links : ""
  boards ||--o| board_snapshots : ""
  boards ||--o{ board_updates : ""
  boards ||--o{ board_versions : ""
  boards ||--o{ comments : ""
  boards ||--o{ ai_jobs : ""
  users ||--o{ comments : writes
  users ||--o{ ai_jobs : requests
  users ||--o{ notifications : receives
  comments ||--o{ notifications : causes
  ai_jobs ||--o{ comments : leaves
```

Comments are in tables, not in the live document. Someone who may only comment then never needs write access to the document.

## Permissions

There are four roles, each including the ones before it: viewer, commenter, editor, owner. A person can have a role through the workspace and through the board; the stronger one counts. A workspace role applies to every board in it, including boards made later.

A workspace always keeps at least one owner. Changes to its members wait for each other by locking the workspace's row, so two owners cannot remove each other at the same moment.

The rule is one function, `can(role, action)` in `packages/contracts/src/roles.ts`. The API, the sync server and the web client all use it. The client only hides buttons with it; the servers enforce it, including on every WebSocket edit. When a role changes, open connections are updated immediately.

People without access to a board get "not found", so they cannot tell whether it exists. Passwords are hashed with Argon2.

## Drawing 2,000 objects

React renders the toolbars and panels. The board itself is one canvas, because thousands of page elements would be slow to move.

- A spatial index finds the objects in view, so only those are drawn.
- When an object changes, only that object is read from the document again.
- Drawing happens at most once per screen refresh.
- The first load of a large board is compressed, to about a quarter of its size for 2,000 notes. Small messages are not: compressing every cursor movement made each one cost five times the CPU when measured.
- The page starts connecting to the sync server while the user's profile is still loading. The login token is sent once the board takes the connection over. With a 200 ms round trip, this opened a 2,000-object board about 0.24 seconds sooner.

## Export and templates

Both run in the browser, so they cost the server nothing.

- **PNG** uses the same drawing code as the screen, on a larger hidden canvas. Very large boards get a smaller scale, because browsers limit the size of a canvas.
- **SVG** is written as real shapes and text. It shares the text and arrow positions with the canvas, so both look the same. User text is escaped, so a note containing markup cannot run a script.
- **PDF** is one page filled by a JPEG of the board, written without a library. The price is that its text cannot be selected.
- **Templates** are lists of objects, added as one ordinary edit. Everyone sees them at once, and one undo removes them.

## Choices and trade-offs

| Choice                                    | Why                                                                                             | What it costs                                                                                      |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Yjs, not Automerge or our own format      | Mature, fast, small updates, with undo and presence included                                    | Its format is binary, so board content cannot be searched with SQL                                 |
| Our own sync server, not a ready-made one | Permission checks, saving and HTTP edits work exactly as needed, and all of it can be explained | More code to maintain                                                                              |
| Our own canvas, not a drawing library     | Full control over speed, and the document stays the only state                                  | Selecting, resizing and text layout had to be written                                              |
| Fastify, not Express                      | Validation and types on every route, and good async error handling                              | Fewer examples online                                                                              |
| Drizzle, not Prisma or TypeORM            | Close to SQL, which compaction needs (row locks, isolation levels), with full types             | Less automation                                                                                    |
| Postgres for updates and snapshots        | One database to run and back up, with transactions for compaction                               | A very large service would move old content to cheaper file storage                                |
| Edits spread before they are saved        | Others see them without waiting for the database                                                | If the server crashes in that moment, the edit is safe only in browsers, which send it again later |
| Login tokens without server sessions      | The API and sync server can both check them without shared state                                | A token cannot be withdrawn before it expires after 7 days. Roles are checked separately and live  |
| One container on free hosting             | Costs nothing and is simple to deploy                                                           | No spare server: a restart interrupts everyone briefly, and waiting AI jobs are lost               |

## What would come next

- Run two or more sync servers on the live site. The code supports it; the free plan does not.
- Create several objects in one HTTP request, to fill a board faster.
- Keep the job queue in a Redis that survives restarts.
