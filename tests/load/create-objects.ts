/** Measures HTTP writes under load: npx tsx tests/load/create-objects.ts [baseUrl] [count] [parallel] */
const [baseUrl = 'http://localhost:4000', count = '2000', parallel = '100'] = process.argv.slice(2);

const session = await (await fetch(`${baseUrl}/api/eval/session`, { method: 'POST' })).json();
const url = `${baseUrl}/api/boards/${session.board_id}/objects`;
const headers = {
  authorization: `Bearer ${session.editor_token}`,
  'content-type': 'application/json',
};

const times: number[] = [];
let next = 0;
async function user() {
  while (next < Number(count)) {
    const n = next++;
    const started = performance.now();
    const body = {
      type: 'sticky',
      x: (n % 50) * 200,
      y: Math.floor(n / 50) * 200,
      text: `Note ${n}`,
    };
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
    await response.arrayBuffer();
    times.push(performance.now() - started);
  }
}

const started = performance.now();
await Promise.all(Array.from({ length: Number(parallel) }, user));
const seconds = (performance.now() - started) / 1000;
const { objects } = await (await fetch(url, { headers })).json();
times.sort((a, b) => a - b);
const percentile = (p: number) => times[Math.floor(times.length * p)]!.toFixed(0);
console.log(
  `${objects.length}/${count} stored in ${seconds.toFixed(1)} s ` +
    `(${Math.round(Number(count) / seconds)}/s), median ${percentile(0.5)} ms, p95 ${percentile(0.95)} ms`,
);
export {};
