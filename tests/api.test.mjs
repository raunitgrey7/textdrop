// Runs every rule of the app over HTTP.
//   npm test                          builds nothing, starts the built app on a free port with an empty database
//   BASE_URL=https://... npm test     runs the same checks against a deployed app (TEST_MODE=1 must be set there)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { after, before, describe, test } from 'node:test';

let base = process.env.BASE_URL?.replace(/\/$/, '');
let server;

const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

before(async () => {
  if (base) return;
  const port = await freePort();
  const env = { ...process.env, TEST_MODE: '1', LOCAL_DB: 'memory://', DATABASE_URL: '' };
  server = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-p', String(port)],
    { env, stdio: ['ignore', 'pipe', 'inherit'] },
  );
  base = await new Promise((resolve, reject) => {
    let printed = '';
    server.stdout.on('data', (part) => {
      printed += part;
      const address = printed.match(/Local:\s+(\S+)/)?.[1];
      if (address && printed.includes('Ready')) resolve(address);
    });
    server.on('exit', () => reject(new Error(`The app did not start:\n${printed}`)));
  });
});
after(() => server?.kill());

const post = (body, headers = {}) =>
  fetch(`${base}/api/pastes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const create = async (body, headers) => {
  const response = await post(body, headers);
  assert.equal(response.status, 201);
  return response.json();
};
const read = async (id, headers = {}) => {
  const response = await fetch(`${base}/api/pastes/${id}`, { headers });
  assert.match(response.headers.get('content-type'), /^application\/json/);
  return { status: response.status, body: await response.json() };
};
const open = async (id, headers = {}) => {
  const response = await fetch(`${base}/p/${id}`, { headers });
  assert.match(response.headers.get('content-type'), /^text\/html/);
  return { status: response.status, html: await response.text() };
};
const at = (time) => ({ 'x-test-now-ms': String(time) });

test('health check', async () => {
  const response = await fetch(`${base}/api/healthz`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});

describe('creating', () => {
  test('gives an id and a link on the same site', async () => {
    const { id, url } = await create({ content: 'hello' });
    assert.equal(url, `${new URL(base).origin}/p/${id}`);
  });

  const refused = {
    'no content': {},
    'empty content': { content: '' },
    'content is a number': { content: 5 },
    'content is null': { content: null },
    'ttl_seconds is 0': { content: 'x', ttl_seconds: 0 },
    'ttl_seconds is negative': { content: 'x', ttl_seconds: -5 },
    'ttl_seconds is not whole': { content: 'x', ttl_seconds: 1.5 },
    'ttl_seconds is a string': { content: 'x', ttl_seconds: '60' },
    'ttl_seconds is beyond every calendar': { content: 'x', ttl_seconds: Number.MAX_SAFE_INTEGER },
    'max_views is 0': { content: 'x', max_views: 0 },
    'max_views is negative': { content: 'x', max_views: -1 },
    'max_views is not whole': { content: 'x', max_views: 2.5 },
    'max_views is true': { content: 'x', max_views: true },
    'a character that Postgres cannot store': { content: 'a\0b' },
    'half of an emoji': { content: '\ud83d' },
    'a list': [],
    'the word null': 'null',
    'broken JSON': '{"content": ',
    'an empty body': '',
  };
  for (const [name, body] of Object.entries(refused)) {
    test(`refuses: ${name}`, async () => {
      const response = await post(body);
      assert.equal(response.status, 400);
      assert.equal(typeof (await response.json()).error, 'string');
    });
  }

  test('refuses more than 1 MB', async () => {
    const response = await post({ content: 'x'.repeat(1_000_001) });
    assert.equal(response.status, 413);
    assert.equal(typeof (await response.json()).error, 'string');
  });
});

describe('reading', () => {
  test('returns exactly the same text, also when it looks odd', async () => {
    const content =
      '  first line\r\n\tsecond "line" \\ </pre><script>alert(1)</script> ünï 日本 👩‍🚀 $1 ${x} %00 \u2028 \n\n';
    const { id } = await create({ content });
    assert.deepEqual(await read(id), {
      status: 200,
      body: { content, remaining_views: null, expires_at: null },
    });
  });

  test('unknown ids are not found', async () => {
    for (const id of [
      'doesnotexist',
      'x',
      "' OR 1=1 --".replaceAll(' ', '%20'),
      'a%2Fb',
      'a'.repeat(500),
    ]) {
      const { status, body } = await read(id);
      assert.equal(status, 404, id);
      assert.equal(typeof body.error, 'string');
    }
  });
});

describe('view limit', () => {
  for (const limit of [1, 2]) {
    test(`max_views ${limit}`, async () => {
      const { id } = await create({ content: 'counted', max_views: limit });
      for (let left = limit - 1; left >= 0; left--) {
        const { status, body } = await read(id);
        assert.equal(status, 200);
        assert.equal(body.remaining_views, left);
      }
      assert.equal((await read(id)).status, 404);
      assert.equal((await open(id)).status, 404);
    });
  }

  test('30 requests at the same moment get exactly the 5 allowed views', async () => {
    const { id } = await create({ content: 'busy', max_views: 5 });
    const answers = await Promise.all(Array.from({ length: 30 }, () => read(id)));
    const left = answers
      .filter((answer) => answer.status === 200)
      .map((answer) => answer.body.remaining_views);
    assert.deepEqual(left.sort(), [0, 1, 2, 3, 4]);
    assert.equal(answers.filter((answer) => answer.status === 404).length, 25);
  });
});

describe('expiry', () => {
  test('available before the time, gone from that moment on', async () => {
    const start = Date.now();
    const { id } = await create({ content: 'short', ttl_seconds: 60 }, at(start));
    const before = await read(id, at(start + 59_999));
    assert.equal(before.status, 200);
    assert.equal(before.body.expires_at, new Date(start + 60_000).toISOString());
    assert.equal((await read(id, at(start + 60_000))).status, 404);
    assert.equal((await open(id, at(start + 60_000))).status, 404);
  });

  test('uses the real time without the header', async () => {
    const { id } = await create({ content: 'one second', ttl_seconds: 1 });
    assert.equal((await read(id)).status, 200);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    assert.equal((await read(id)).status, 404);
  });

  test('a senseless time header is ignored', async () => {
    const { id } = await create({ content: 'x', ttl_seconds: 60 });
    for (const time of ['tomorrow', '-1', '1e99', '9'.repeat(40)])
      assert.equal((await read(id, at(time))).status, 200, time);
  });

  test('with both limits the first one that is reached counts', async () => {
    const start = Date.now();
    const views = await create({ content: 'x', ttl_seconds: 60, max_views: 1 }, at(start));
    assert.equal((await read(views.id, at(start + 1000))).status, 200);
    assert.equal((await read(views.id, at(start + 2000))).status, 404);
    const time = await create({ content: 'x', ttl_seconds: 60, max_views: 5 }, at(start));
    assert.equal((await read(time.id, at(start + 1000))).body.remaining_views, 4);
    assert.equal((await read(time.id, at(start + 61_000))).status, 404);
  });
});

describe('the page', () => {
  test('shows the text and counts as a view', async () => {
    const { id } = await create({ content: 'visible words', max_views: 2 });
    const { status, html } = await open(id);
    assert.equal(status, 200);
    assert.ok(html.includes('visible words'));
    assert.equal((await read(id)).body.remaining_views, 0);
    assert.equal((await open(id)).status, 404);
  });

  test('shows HTML as text and never runs it', async () => {
    const { id } = await create({
      content: '<script>alert(1)</script><img src=x onerror=alert(1)>',
    });
    const { html } = await open(id);
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!html.includes('<script>alert(1)'));
    assert.ok(!html.includes('<img src=x'));
  });

  test('says so when a text is not available', async () => {
    const { status, html } = await open('doesnotexist');
    assert.equal(status, 404);
    assert.ok(html.includes('This text is not available'));
  });
});

test('wrong methods and unknown API addresses answer with JSON too', async () => {
  for (const [method, path, status] of [
    ['GET', '/api/pastes', 405],
    ['DELETE', '/api/pastes/doesnotexist', 405],
    ['POST', '/api/healthz', 405],
    ['GET', '/api/nothing/here', 404],
  ]) {
    const response = await fetch(base + path, { method });
    assert.equal(response.status, status, path);
    assert.equal(typeof (await response.json()).error, 'string');
  }
});
