import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from './worker.mjs';

const { test } = process.env.VITEST ? await import('vitest') : await import('node:test');
const basic = 'Basic ' + btoa('qa:demo');
const reader = 'Bearer read';
const writer = 'Bearer write';
const run = '/run-42-1';

function setup() {
  const data = new Map();
  const env = {
    READ_KEY: 'read', WRITE_KEY: 'write',
    RUNS: {
      list: ({ prefix }) => ({ keys: [...data.keys()].filter(name => name.startsWith(prefix)).map(name => ({ name })) }),
      get: name => data.get(name) ?? null,
      put(name, value, options) {
        assert.equal(options.expirationTtl, 7 * 86400);
        data.set(name, value);
      }
    }
  };
  function send(path, auth, body) {
    const headers = new Headers();
    if (auth) headers.set('authorization', auth);
    if (body !== undefined) headers.set('content-length', String(Buffer.byteLength(body)));
    return worker.fetch(new Request('https://example.org' + path, {
      method: body === undefined ? 'GET' : 'PUT', headers, body
    }), env);
  }
  return { env, send };
}

const origin = 'https://zapp-qa-dashboard.juancruzmunozalbelo.workers.dev';
const callback = '/auth/sso/callback';

function cookie(response) {
  const value = response.headers.getSetCookie()[0];
  assert.match(value, /HttpOnly/i);
  assert.match(value, /Secure/i);
  return value.split(';')[0];
}

async function login(identityId = 'id_juancruz', role = 'owner') {
  const { env } = setup();
  env.GATE_SESSION_SECRET = 'a'.repeat(64);
  const get = (path, headers = {}) => worker.fetch(new Request(origin + path, { headers }), env);
  const start = await get('/', { authorization: basic });
  assert.equal(start.status, 302);
  const url = new URL(start.headers.get('location'));
  assert.equal(url.origin + url.pathname, 'https://id.juancruzalbelo.com.ar/authorize');
  const params = url.searchParams;
  assert.equal(params.get('client_id'), 'nod');
  assert.equal(params.get('redirect_uri'), origin + callback);
  assert.equal(params.get('code_challenge_method'), 'S256');
  const state = params.get('state');
  assert.ok(state);
  env.AUTH_SSO = {
    async exchangeAuthorizationCode(input) {
      assert.equal(input.code, 'abc');
      assert.equal(input.clientId, 'nod');
      assert.equal(input.redirectUri, origin + callback);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input.codeVerifier));
      assert.equal(Buffer.from(digest).toString('base64url'), params.get('code_challenge'));
      return { ok: true, claims: { identityId, membership: { clientId: 'nod', role } } };
    }
  };
  const finish = (value = state) => get(callback + '?code=abc&state=' + encodeURIComponent(value), { cookie: cookie(start) });
  return { get, finish, env };
}

test('The dashboard requires a signed owner session after PKCE login', async () => {
  const { get, finish } = await login();
  const result = await finish();
  assert.equal(result.status, 302);
  assert.equal(new URL(result.headers.get('location'), origin).href, origin + '/');
  const session = cookie(result);
  const response = await get('/', { cookie: session });
  assert.equal(response.status, 200);
  // The deployment script replaces this placeholder with the page.
  assert.equal(await response.text(), '__DASHBOARD__');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await get('/', { cookie: session + 'x' })).status, 302);
  assert.equal((await get('/runs', { cookie: session })).status, 403);
});

test('The dashboard rejects invalid state before calling the issuer', async () => {
  const { finish, env } = await login();
  delete env.AUTH_SSO;
  assert.equal((await finish('wrong')).status, 400);
});

test('The dashboard denies other owners and non-owner memberships', async () => {
  assert.equal((await (await login('other')).finish()).status, 403);
  assert.equal((await (await login('id_juancruz', 'viewer')).finish()).status, 403);
});

test('The relay separates read and write access', async () => {
  const { send, env } = setup();
  for (const auth of [undefined, basic, writer]) {
    assert.equal((await send('/runs', auth)).status, 403);
    assert.equal((await send(run, auth)).status, 403);
  }
  for (const auth of [undefined, basic, reader]) {
    assert.equal((await send(run, auth, '[{}]')).status, 403);
  }
  delete env.READ_KEY;
  delete env.WRITE_KEY;
  assert.equal((await send('/runs', 'Bearer undefined')).status, 403);
  assert.equal((await send(run, 'Bearer undefined', '[{}]')).status, 403);
});

test('The relay lists and retrieves a report after a write', async () => {
  const { send } = setup();
  const reports = [{ cases: [{ id: 'C1' }] }];
  assert.equal((await send(run, reader)).status, 404);
  assert.equal((await send(run, writer, JSON.stringify(reports))).status, 201);
  assert.deepEqual(await (await send('/runs', reader)).json(), ['run-42-1']);
  assert.deepEqual(await (await send(run, reader)).json(), reports);
});

test('Invalid requests leave the relay empty', async () => {
  const { send } = setup();
  assert.equal((await send('/run-x', writer, '[{}]')).status, 404);
  for (const body of ['{', '{}', '[]', '[1,2,3,4,5,6]']) {
    assert.equal((await send(run, writer, body)).status, 400);
  }
  assert.equal((await send(run, writer, 'x'.repeat(1000001))).status, 413);
  assert.deepEqual(await (await send('/runs', reader)).json(), []);
});

test('Only a signed owner session can read Langfuse metrics', async () => {
  const { get, finish, env } = await login();
  const session = cookie(await finish());
  const metrics = {
    updatedAt: '2026-12-22T01:30:00Z', traces: 66, scores: 269,
    breakdown: [{ name: 'judge', values: { PASS: 2, FAIL: 5, REVIEW: 1 } }]
  };
  env.RUNS.get = name => name === 'metrics' ? JSON.stringify(metrics) : null;
  for (const headers of [{}, { authorization: reader }, { cookie: session + 'x' }]) {
    assert.equal((await get('/metrics', headers)).status, 401);
  }
  const response = await get('/metrics', { cookie: session });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), metrics);
});

test('Missing metrics return a service error for the owner', async () => {
  const { get, finish } = await login();
  assert.equal((await get('/metrics', { cookie: cookie(await finish()) })).status, 503);
});

test('The report writer cannot publish metrics', async () => {
  const { env } = setup();
  const request = new Request(origin + '/metrics', {
    method: 'PUT', headers: { authorization: writer }, body: '{}'
  });
  assert.equal((await worker.fetch(request, env)).status, 403);
});

test('The metrics publisher must supply numeric counts', async () => {
  const {env}=setup();
  env.METRICS_KEY='publisher';
  let saved;
  env.RUNS.put=(key,value)=>{assert.equal(key,'metrics'); saved=JSON.parse(value)};
  const put=data=>worker.fetch(new Request(origin+'/metrics',{
    method:'PUT',headers:{authorization:'Bearer publisher'},body:JSON.stringify(data)
  }),env);
  const data={traces:1,scores:1,updatedAt:new Date().toISOString(),breakdown:[{name:'judge',values:{PASS:1}}]};
  assert.equal((await put(data)).status,204);
  assert.deepEqual(saved,data);
  assert.equal((await put({...data,scores:-1})).status,400);
});

const secret = 'a'.repeat(64);
const later = 4102444800000;

// Sign a cookie value independently of the worker: base64url payload, dot, HMAC-SHA-256 of that text.
function sign(payload, key = secret) {
  const encoded = Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload)).toString('base64url');
  return encoded + '.' + createHmac('sha256', key).update(encoded).digest('base64url');
}
const sessionCookie = value => ({ cookie: '__Host-zapp_session=' + value });

test('A valid session works with other cookies and with every base64url character', async () => {
  const { get } = await login();
  const valid = sign({ purpose: 'owner', exp: later });
  for (const value of ['theme=dark; __Host-zapp_session=' + valid, 'flag;__Host-zapp_session=' + valid + ' ; a=b']) {
    assert.equal((await get('/', { cookie: value })).status, 200);
  }
  for (let n = 0; n < 20; n++) {
    const response = await get('/', sessionCookie(sign({ purpose: 'owner', exp: later, note: '>>>???>>>???' + 'x'.repeat(n) })));
    assert.equal(response.status, 200);
  }
});

test('The dashboard rejects forged, damaged and expired sessions', async () => {
  const { get } = await login();
  const valid = sign({ purpose: 'owner', exp: later });
  const [payload, signature] = valid.split('.');
  const rejected = {
    'other key': sign({ purpose: 'owner', exp: later }, 'b'.repeat(64)),
    'short signature': payload + '.' + signature.slice(0, -1),
    'no signature': payload + '.',
    'no dot': payload,
    'no payload': '.' + signature,
    'extra part': valid + '.x',
    'payload from another session': sign({ purpose: 'owner', exp: later, id: 1 }).split('.')[0] + '.' + signature,
    'login transaction': sign({ purpose: 'tx', exp: later }),
    'no purpose': sign({ exp: later }),
    'expired': sign({ purpose: 'owner', exp: Date.now() - 1000 }),
    'no expiry': sign({ purpose: 'owner' }),
    'text expiry': sign({ purpose: 'owner', exp: String(later) }),
    'not JSON': sign('owner'),
    'null': sign('null')
  };
  for (const [name, value] of Object.entries(rejected)) {
    assert.equal((await get('/metrics', sessionCookie(value))).status, 401, name);
    assert.equal((await get('/', sessionCookie(value))).status, 302, name);
  }
  assert.equal((await get('/metrics', { cookie: 'other=' + valid })).status, 401);
  // One wrong character at any position must be enough.
  for (let n = 0; n < signature.length; n++) {
    const changed = signature.slice(0, n) + (signature[n] === 'A' ? 'B' : 'A') + signature.slice(n + 1);
    assert.equal((await get('/metrics', sessionCookie(payload + '.' + changed))).status, 401, 'position ' + n);
  }
});

test('The dashboard needs its own origin, the GET method and a secret', async () => {
  const { env } = await login();
  const status = async (url, options, bindings = env) => (await worker.fetch(new Request(url, options), bindings)).status;
  assert.equal(await status(origin + '/'), 302);
  assert.equal(await status('https://example.org/'), 403);
  assert.equal(await status(origin + '/', { method: 'POST' }), 403);
  assert.equal(await status(origin + '/', {}, { ...env, GATE_SESSION_SECRET: '' }), 403);
});

test('The login accepts only its own unexpired transaction', async () => {
  const { get, env } = await login();
  delete env.AUTH_SSO;
  const status = async (query, payload) => (await get(callback + query,
    payload ? { cookie: '__Host-zapp_tx=' + sign(payload) } : {})).status;
  const tx = { purpose: 'tx', state: 's', codeVerifier: 'v', exp: later };
  assert.equal(await status('?code=abc&state=s'), 400);
  assert.equal(await status('?state=s', tx), 400);
  assert.equal(await status('?code=abc', tx), 400);
  assert.equal(await status('?code=abc&state=s', { ...tx, purpose: 'owner' }), 400);
  assert.equal(await status('?code=abc&state=s', { ...tx, exp: Date.now() - 1000 }), 400);
});

test('The dashboard denies incomplete or foreign identity claims', async () => {
  const owner = { identityId: 'id_juancruz', membership: { clientId: 'nod', role: 'owner' } };
  for (const result of [{ ok: false, claims: owner }, { ok: true }, { ok: true, claims: { identityId: 'id_juancruz' } },
    { ok: true, claims: { ...owner, membership: { clientId: 'other', role: 'owner' } } }]) {
    const { finish, env } = await login();
    env.AUTH_SSO = { exchangeAuthorizationCode: async () => result };
    const response = await finish();
    assert.equal(response.status, 403);
    assert.deepEqual(response.headers.getSetCookie(), []);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('The login uses random values, short cookies and an eight-hour session', async () => {
  const { get, finish } = await login();
  const starts = [await get('/'), await get('/')];
  const [first, second] = starts.map(item => new URL(item.headers.get('location')).searchParams);
  assert.equal(first.get('response_type'), 'code');
  assert.ok(first.get('state').length >= 32);
  assert.notEqual(first.get('state'), second.get('state'));
  assert.notEqual(first.get('code_challenge'), second.get('code_challenge'));
  assert.match(starts[0].headers.getSetCookie()[0], /^__Host-zapp_tx=[^;]+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=300$/);
  const [session, clear] = (await finish()).headers.getSetCookie();
  assert.match(session, /^__Host-zapp_session=[^;]+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800$/);
  assert.match(clear, /^__Host-zapp_tx=; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=0$/);
  const { exp } = JSON.parse(Buffer.from(session.split(/[=.]/)[1], 'base64url').toString());
  assert.ok(Math.abs(exp - Date.now() - 8 * 3600000) < 60000);
});

test('Private pages have security headers and their content type', async () => {
  const { get, env } = await login();
  env.RUNS.get = () => '{}';
  const session = sessionCookie(sign({ purpose: 'owner', exp: later }));
  for (const [path, type] of [['/', 'text/html; charset=utf-8'], ['/metrics', 'application/json']]) {
    const { headers } = await get(path, session);
    assert.equal(headers.get('content-type'), type);
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('x-frame-options'), 'DENY');
    assert.equal(headers.get('referrer-policy'), 'no-referrer');
  }
  for (const path of ['/metrics', callback]) assert.equal((await get(path)).headers.get('cache-control'), 'no-store');
});

// Unlike setup(), this store accepts metrics and keeps the expiry of each key.
function relay(keys = { READ_KEY: 'read', WRITE_KEY: 'write', METRICS_KEY: 'publisher' }) {
  const data = new Map(), expiry = {};
  const env = { ...keys, RUNS: {
    list: ({ prefix }) => ({ keys: [...data.keys()].filter(name => name.startsWith(prefix)).map(name => ({ name })) }),
    get: name => data.get(name) ?? null,
    put(name, value, { expirationTtl } = {}) { data.set(name, value); expiry[name] = expirationTtl; }
  } };
  const send = (method, path, auth, body, length = body && Buffer.byteLength(body)) => worker.fetch(new Request(origin + path, {
    method, body, headers: { ...auth && { authorization: auth }, ...length && { 'content-length': String(length) } }
  }), env);
  return { data, expiry, send };
}
const metrics = { traces: 0, scores: 0, updatedAt: '2026-12-22T01:30:00Z', breakdown: [] };
const publisher = 'Bearer publisher';

test('Only the metrics key can publish metrics', async () => {
  const { data, send } = relay();
  const body = JSON.stringify(metrics);
  for (const auth of [undefined, reader, writer, basic, 'publisher', publisher + 'x']) {
    assert.equal((await send('PUT', '/metrics', auth, body)).status, 403);
  }
  assert.equal((await send('POST', '/metrics', publisher, body)).status, 403);
  assert.equal((await relay({}).send('PUT', '/metrics', 'Bearer undefined', body)).status, 403);
  assert.equal(data.size, 0);
});

test('Published metrics expire after 30 minutes and are not a run', async () => {
  const { expiry, send } = relay();
  assert.equal((await send('PUT', '/metrics', publisher, JSON.stringify(metrics))).status, 204);
  assert.equal(expiry.metrics, 1800);
  assert.deepEqual(await (await send('GET', '/runs', reader)).json(), []);
});

test('Metrics accept the names, values and counts of the contract only', async () => {
  const { data, send } = relay();
  const put = async body => (await send('PUT', '/metrics', publisher, typeof body === 'string' ? body : JSON.stringify(body))).status;
  const row = (name, values) => ({ ...metrics, breakdown: [{ name: 'judge', values: { PASS: 1 } }, { name, values }] });
  for (const body of ['{', 'null', '5', { ...metrics, traces: -1 }, { ...metrics, traces: 1.5 }, { ...metrics, traces: '1' }, { ...metrics, scores: undefined },
    { ...metrics, updatedAt: 'today' }, { ...metrics, breakdown: undefined }, { ...metrics, breakdown: [null] },
    row(undefined, { PASS: 1 }), row('', { PASS: 1 }), row('Judge', { PASS: 1 }), row('judge1', { PASS: 1 }), row('a'.repeat(65), { PASS: 1 }), row('judge'),
    row('judge', { '': 1 }), row('judge', { pASS: 1 }), row('judge', { PASSx: 1 }), row('judge', { ['A'.repeat(33)]: 1 }),
    row('judge', { PASS: -1 }), row('judge', { PASS: 1, FAIL: '1' })]) {
    assert.equal(await put(body), 400, JSON.stringify(body));
  }
  assert.equal(data.size, 0);
  for (const body of [row('a', { A: 0 }), row('handoff-agreement', { 0: 3, 1: 21 }), row('a'.repeat(64), { ['A'.repeat(32)]: 1, NO_CLAIM: 2 })]) {
    assert.equal(await put(body), 204, JSON.stringify(body));
  }
});

test('The relay checks the size, the path and the method of a run', async () => {
  const { data, expiry, send } = relay();
  assert.equal((await send('PUT', run, writer, '[{}]', 0)).status, 413);
  assert.equal((await send('PUT', run, writer, '[{}]', 1000001)).status, 413);
  for (const path of ['/run-1', '/run-1-', '/run--1', '/run-1-1x', '/x/run-1-1', '/metrics-1']) {
    assert.equal((await send('PUT', path, writer, '[{}]')).status, 404, path);
  }
  assert.equal(data.size, 0);
  assert.equal((await send('PUT', '/run-12-34', writer, '[1,2,3,4,5]', 1000000)).status, 201);
  assert.equal(expiry['run-12-34'], 7 * 86400);
  assert.equal((await send('POST', run, reader, '[{}]')).status, 405);
  assert.equal((await send('POST', '/runs', reader, '[{}]')).status, 404);
  for (const path of ['/runs', '/run-12-34']) {
    const response = await send('GET', path, reader);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});
