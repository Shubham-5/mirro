# Mirro

A whiteboard that a whole team can edit at once, with an AI assistant that groups sticky notes, draws diagrams from text and summarises boards.

**Live:** https://mirro-hurn.onrender.com

How it works inside, and why: [ARCHITECTURE.md](ARCHITECTURE.md)

## Try it

All four accounts share one board, "Demo board". The password for each is `mirro-demo`.

| Email                     | Can                                         |
| ------------------------- | ------------------------------------------- |
| `owner@mirro.example`     | Everything, including sharing and deleting  |
| `editor@mirro.example`    | Edit, use the AI, save and restore versions |
| `commenter@mirro.example` | Look and comment                            |
| `viewer@mirro.example`    | Look                                        |

To see it work live, log in as the owner in one window and as the editor in a private window, then open the same board in both. You can also register your own account.

These accounts are public, so do not put anything private on the demo board.

## Features

| Area        | Status  | What works                                                                                                                                        |
| ----------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts    | Done    | Register, log in, workspaces with members, four roles, invitations to a workspace or a single board, share links with a role                      |
| Canvas      | Done    | Sticky notes, rectangles, ellipses, text, connectors, frames; pan, zoom, select, move, resize, colour, duplicate; undo and redo of your own edits |
| Realtime    | Done    | Live edits, cursors, names, and who is on the board                                                                                               |
| Offline     | Done    | Keep editing without a connection; edits merge when it returns                                                                                    |
| History     | Done    | Automatic and named versions, preview, restore for everyone                                                                                       |
| Comments    | Done    | Conversations on objects, `@mentions`, notifications, resolve                                                                                     |
| AI          | Done    | Group notes into themes, text to diagram, summary with action items; shows progress, any editor can undo                                          |
| Performance | Partly  | Smooth panning with 2,000 objects. See [Known limits](#known-limits) for the free hosting                                                         |
| Two servers | Done    | Realtime across several sync servers through Redis. Covered by integration tests; the live site runs one                                          |
| Export      | Not yet | PNG, SVG and PDF                                                                                                                                  |
| Templates   | Not yet | Retrospective, user journey                                                                                                                       |

## Run it on your computer

You need Node.js 24 and Docker.

```bash
npm install
cp .env.example .env
npm run infra:up      # Postgres and Redis in Docker
npm run db:migrate
npm run dev
```

Open http://localhost:5173 and register an account. The demo accounts exist only on the live site.

### Settings

`.env.example` lists every setting with a working value for development. The ones worth knowing:

| Setting                                 | Meaning                                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| `DATABASE_URL`, `REDIS_URL`             | Where Postgres and Redis are                                                       |
| `JWT_SECRET`                            | Signs login tokens. At least 32 characters; use a random value outside development |
| `INTERNAL_SECRET`                       | Protects the calls between our own servers. At least 32 characters                 |
| `EVAL_HOOKS`                            | `true` turns on the test hook below                                                |
| `AI_PROVIDER`                           | `fake` returns sample answers and needs no key                                     |
| `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` | For `AI_PROVIDER=openai-compatible`, for example a free key from Groq              |

## Tests

```bash
npm run typecheck
npm run lint
npm run test:unit      # no database needed
npm test               # unit and integration tests
npm run test:browser   # real browsers; run "npx playwright install chromium" once first
```

The integration and browser tests need `npm run infra:up` and `npm run db:migrate`. The integration tests start two sync servers and check that edits, cursors and comments reach people on both.

The browser tests also run against a deployed site. In a Unix shell:

```bash
BASE_URL=https://mirro-hurn.onrender.com npm run test:browser
```

## Test hooks and object API

With `EVAL_HOOKS=true`, which is set on the live site, this creates a board with one user for each role:

```bash
curl -X POST https://mirro-hurn.onrender.com/api/eval/session
# {"board_id","owner_token","editor_token","commenter_token","viewer_token"}
```

Send a token as `Authorization: Bearer <token>`. Every change goes through the same live document as the canvas, so open browsers show it at once.

| Request                                      | Body                                                                                           | Answer               |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------- |
| `GET /api/boards/{board_id}/objects`         |                                                                                                | `{"objects": [...]}` |
| `POST /api/boards/{board_id}/objects`        | `type` (`sticky`, `rect`, `ellipse`, `text`, `connector`, `frame`), `x`, `y`, `w`, `h`, `text` | `{"id"}`             |
| `PATCH /api/boards/{board_id}/objects/{id}`  | The fields to change                                                                           | The object           |
| `DELETE /api/boards/{board_id}/objects/{id}` |                                                                                                | `{"id"}`             |

To open a board in a browser as one of these users, add the token: `/board/{board_id}?token=<token>`. It logs in that tab only.

## Project structure

```
apps/
  web/           React client with its own canvas renderer
  api/           Accounts, boards, sharing, comments, versions, AI requests
  sync/          Holds the live documents and saves them
  worker/        Runs AI jobs
packages/
  board-model/   What a board looks like as a shared document, and how to edit it
  contracts/     Types, validation and permission rules used by all apps
  db/            Tables, migrations and shared queries
  server-kit/    Code the servers share: settings, tokens, calls to the sync server
infra/           Docker setup for development and deployment
tests/           Integration, browser and load tests
```

## Deployment

`Dockerfile` builds one container with all services, Redis and Caddy, which serves the web client and routes requests. It runs on Render's free plan, with Postgres on Neon. The container needs `DATABASE_URL`, `JWT_SECRET`, `EVAL_HOOKS` and the `AI_` settings; it updates the database itself when it starts.

## Known limits

These come from the free hosting:

- The live server has a tenth of a CPU core. It creates about 25 to 35 objects per second over HTTP. Larger bursts are not lost, but wait longer.
- The free AI plan allows a limited number of requests each day. When it runs out, AI jobs fail with a message and the rest keeps working.

And these from the app:

- Only people who already have an account can be invited. No email is sent.
- An AI result can be undone but not redone. Ask again instead.
- Notifications about other boards can take up to 30 seconds to appear.

## AI usage

I built this project with Claude Code, an AI coding assistant.

- **What the AI did:** suggested the tech stack with reasons, wrote most of the code, tests and documentation, reviewed changes for bugs, and tested the live site.
- **What I did:** set the requirements and priorities, questioned and approved the stack, set the folder structure and code style, chose the hosting, set up the deployment, and approved the commits.
- **How it was checked:** type checks, linting, 67 unit and integration tests, 16 browser tests, and test runs against the live site.
- **Example of a measured decision:** compressing all WebSocket messages made each cursor movement cost five times the CPU, so only large messages are compressed.
- **AI inside the product:** the assistant on the board uses `openai/gpt-oss-120b` through Groq.
