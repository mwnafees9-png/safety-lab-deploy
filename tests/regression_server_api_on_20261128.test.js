#!/usr/bin/env node
/*
 * Regression: customer servers turn the API on (28 Nov 2026, TD-14).
 *
 * install.sh gave the AI service on the all-in-one server (and the VMware appliance, which runs the same
 * script) no database: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY were never written. So on a customer's
 * own server the tool connections, the Safety Lab API and MCP server, and the AI audit ledger could not
 * work for web users. Now install.sh writes both into stack/ai-proxy.env on every run, from stack/.env,
 * the same way it writes the seat settings.
 *
 *   [A] the block, cut out of install.sh and run with bash in a temp folder (the shipped code, not a copy):
 *       A1 the two lines are written, the gateway address and the key from stack/.env; the file stays owner-only
 *       A2 run again: one of each line, never two; lines already there (the AI key, the seat settings) kept
 *       A3 a changed service key in stack/.env is carried over on the next run
 *       A4 no service key in stack/.env: it stops with a plain reason, and writes nothing half-done
 *   [B] the real server.mjs, started with the ai-proxy.env the block wrote, against a stand-in gateway:
 *       B1 /v1/ai/health says "api" and "mcp"; started with the env as it was before, it does not
 *       B2 a web user's sign-in is checked with the gateway (the service key as apikey) and that user's
 *          saved key is read with the service key: no saved key gives "no_byo_key", not "Auth backend
 *          unreachable" as before
 *   [C] Caddy sends /v1/mcp/ (trailing slash, which the API accepts) to the AI service, not to Studio
 *   [mutation] the block removed from install.sh turns [A] and [B] red
 *
 * Run: node tests/regression_server_api_on_20261128.test.js
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), http = require('http');
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (d ? ' (' + String(d).slice(0, 500) + ')' : '')); } };
const REPO = path.join(__dirname, '..'), KIT = path.join(REPO, 'customer-install', 'selfhost');
let text = fs.readFileSync(process.env.SL_INSTALL_SH || path.join(KIT, 'install.sh'), 'utf8');
if (process.env.MUTATE === 'noblock') {
  const s = text.indexOf('SVC_KEY=$(grep'), e = text.indexOf('unset SVC_KEY');
  text = text.slice(0, s) + text.slice(e);
}
const a = text.indexOf('SEAT_KEY=$(grep'), b = text.indexOf('mkdir -p license ai-proxy-data');
check('install.sh has the seat and database block', a > 0 && b > a);
const BLOCK = text.slice(a, b);
const DIE = "die(){ printf '\\nSTOP: %s\\n' \"$*\"; exit 1; }\n";

const KEY1 = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2lnLW9uZS1hYmM_-x', KEY2 = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2lnLXR3by1hYmM_-y';
const PUB = 'sb_publishable_test_123';
function run(stackDir, envText) {
  if (envText != null) fs.writeFileSync(path.join(stackDir, '.env'), envText);
  const sh = path.join(stackDir, '..', 'b.sh');
  fs.writeFileSync(sh, '#!/usr/bin/env bash\nset -euo pipefail\n' + DIE + 'cd ' + JSON.stringify(stackDir) + '\n' + BLOCK + '\n');
  const r = cp.spawnSync('bash', [sh], { encoding: 'utf8' });
  const f = path.join(stackDir, 'ai-proxy.env');
  return { code: r.status, out: (r.stdout || '') + (r.stderr || ''), env: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', mode: fs.existsSync(f) ? (fs.statSync(f).mode & 0o777) : 0 };
}
const lines = (t, k) => t.split('\n').filter(l => l.startsWith(k + '='));
const BEFORE = 'ANTHROPIC_API_KEY=sk-ant-test\nLICENSE_BACKEND_HOST=safety.example.com\nALLOWED_ORIGINS=https://safety.example.com\nALLOW_NULL_ORIGIN=1\n';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slab-api-on-')), stack = path.join(dir, 'stack');
fs.mkdirSync(stack); fs.writeFileSync(path.join(stack, 'ai-proxy.env'), BEFORE);
console.log('[A] install.sh writes the database settings for the AI service');
let r = run(stack, 'POSTGRES_PASSWORD=x\nSERVICE_ROLE_KEY=' + KEY1 + '\nSUPABASE_PUBLISHABLE_KEY=' + PUB + '\n');
check('A1 SUPABASE_URL is the internal gateway, and the service key is the one in stack/.env', r.code === 0 && lines(r.env, 'SUPABASE_URL').join() === 'SUPABASE_URL=http://api-gw:8000' && lines(r.env, 'SUPABASE_SERVICE_ROLE_KEY').join() === 'SUPABASE_SERVICE_ROLE_KEY=' + KEY1, r.out + r.env);
check('A1 stack/ai-proxy.env stays owner-only (600)', r.mode === 0o600, r.mode.toString(8));
const ENV1 = r.env;
r = run(stack, null);
check('A2 run again: one of each line, never two', lines(r.env, 'SUPABASE_URL').length === 1 && lines(r.env, 'SUPABASE_SERVICE_ROLE_KEY').length === 1 && lines(r.env, 'SEAT_AUTH_KEY').length === 1, r.env);
check('A2 the lines already there are kept: the AI key, the server name, the seat settings', /^ANTHROPIC_API_KEY=sk-ant-test$/m.test(r.env) && /^LICENSE_BACKEND_HOST=safety\.example\.com$/m.test(r.env) && lines(r.env, 'SEAT_AUTH_KEY').join() === 'SEAT_AUTH_KEY=' + PUB, r.env);
r = run(stack, 'SERVICE_ROLE_KEY=' + KEY2 + '\nSUPABASE_PUBLISHABLE_KEY=' + PUB + '\n');
check('A3 a changed service key in stack/.env is carried over on the next run', lines(r.env, 'SUPABASE_SERVICE_ROLE_KEY').join() === 'SUPABASE_SERVICE_ROLE_KEY=' + KEY2, r.env);
const stack2 = path.join(dir, 'stack2'); fs.mkdirSync(stack2); fs.writeFileSync(path.join(stack2, 'ai-proxy.env'), BEFORE);
r = run(stack2, 'SUPABASE_PUBLISHABLE_KEY=' + PUB + '\n');
check('A4 no service key in stack/.env: it stops with a plain reason', r.code !== 0 && /STOP: stack\/\.env has no SERVICE_ROLE_KEY/.test(r.out), r.code + ' ' + r.out);
check('A4 and writes no database lines', lines(r.env, 'SUPABASE_URL').length === 0 && lines(r.env, 'SUPABASE_SERVICE_ROLE_KEY').length === 0, r.env);

console.log('[C] Caddy');
const caddy = fs.readFileSync(path.join(KIT, 'Caddyfile.template'), 'utf8');
check('C /v1/mcp/ goes to the AI service, with /v1/mcp, /v1/projects and /v1/oauth', /@safetylab_ai path [^\n]*\/v1\/mcp \/v1\/mcp\/(\s|$)/.test(caddy) && /@safetylab_ai path [^\n]*\/v1\/oauth\/\*/.test(caddy));

console.log('[B] the real AI service with that file');
const parseEnv = t => Object.fromEntries(t.split('\n').filter(l => /^[A-Z_]+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
(async () => {
  const seen = [];
  const gw = http.createServer((q, s) => {
    seen.push({ url: q.url, apikey: q.headers.apikey, auth: q.headers.authorization });
    if (q.url === '/auth/v1/user') {
      if (q.headers.authorization === 'Bearer ' + USER_JWT && q.headers.apikey === KEY1) { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ id: '11111111-2222-3333-4444-555555555555', email: 'eng@example.com' })); }
      s.writeHead(401); return s.end('{}');
    }
    if (q.url.startsWith('/rest/v1/user_secrets?')) {
      if (q.headers.apikey !== KEY1 || q.headers.authorization !== 'Bearer ' + KEY1) { s.writeHead(401); return s.end('{}'); }
      s.writeHead(200, { 'content-type': 'application/json' }); return s.end('[]');
    }
    s.writeHead(404); s.end('{}');
  });
  const USER_JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.dXNlci1zaWduYXR1cmUtMTIz';
  await new Promise(x => gw.listen(0, '127.0.0.1', x));
  const GW = 'http://127.0.0.1:' + gw.address().port;
  const data = path.join(dir, 'data'); fs.mkdirSync(data);
  async function start(envFile) {
    const port = 20000 + Math.floor(Math.random() * 20000);
    const e = Object.assign({}, parseEnv(envFile), { PORT: String(port), HOST: '127.0.0.1', LICENSE_MODE: 'offline', LICENSE_FILE: path.join(dir, 'none.lic'), SEAT_DATA_DIR: data, PATH: process.env.PATH });
    if (e.SUPABASE_URL) e.SUPABASE_URL = GW;   // the stand-in for api-gw:8000 (that name only resolves inside the stack)
    const p = cp.spawn(process.execPath, [path.join(KIT, 'ai-proxy', 'server.mjs')], { env: e, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; p.stdout.on('data', d => log += d); p.stderr.on('data', d => log += d);
    for (let i = 0; i < 50 && !/listening/.test(log); i++) await new Promise(x => setTimeout(x, 100));
    return { p, base: 'http://127.0.0.1:' + port, log: () => log };
  }
  const call = async (base, p, opt) => { const res = await fetch(base + p, opt); let j = null; try { j = await res.json(); } catch (_) {} return { status: res.status, j }; };
  const msg = { method: 'POST', headers: { authorization: 'Bearer ' + USER_JWT, origin: 'https://safety.example.com', 'content-type': 'application/json' }, body: JSON.stringify({ model: 'claude-sonnet-4-5', max_tokens: 10, messages: [{ role: 'user', content: 'hi' }] }) };
  let s1, s0;
  try {
    s1 = await start(ENV1);
    const h1 = await call(s1.base, '/v1/ai/health');
    check('B1 with the file install.sh writes, /v1/ai/health says "api" and "mcp"', h1.status === 200 && h1.j.features.includes('api') && h1.j.features.includes('mcp'), JSON.stringify(h1) + s1.log());
    const m1 = await call(s1.base, '/v1/ai/anthropic/messages', msg);
    check('B2 a web user is signed in through the gateway and their saved key is looked up: none saved gives "no_byo_key"', m1.status === 402 && m1.j && m1.j.error.type === 'no_byo_key', JSON.stringify(m1));
    check('B2 the gateway was asked with the service key: who the user is, then that user\'s saved key and nobody else\'s', seen.some(x => x.url === '/auth/v1/user' && x.apikey === KEY1) && seen.some(x => /^\/rest\/v1\/user_secrets\?user_id=eq\.11111111-2222-3333-4444-555555555555&kind=eq\.anthropic_key/.test(x.url) && x.apikey === KEY1), JSON.stringify(seen));
    s0 = await start(BEFORE);
    const h0 = await call(s0.base, '/v1/ai/health');
    check('B1 started with the file as it was before, it does not offer the API', h0.status === 200 && !h0.j.features.includes('api') && !h0.j.features.includes('mcp'), JSON.stringify(h0));
    const m0 = await call(s0.base, '/v1/ai/anthropic/messages', msg);
    check('B2 (before) the same web user got "Auth backend unreachable"', m0.status === 502 && m0.j && m0.j.error.type === 'upstream_down', JSON.stringify(m0));
  } finally {
    if (s1) s1.p.kill(); if (s0) s0.p.kill(); gw.close(); fs.rmSync(dir, { recursive: true, force: true });
  }

  if (!process.env.MUTATE && !process.env.NO_MUT) {
    console.log('\n[mutation] the block removed from install.sh turns the test red');
    const m = cp.spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { MUTATE: 'noblock' }), encoding: 'utf8' });
    const red = m.status !== 0 && /FAIL  A1/.test(m.stdout) && /FAIL  B1 with the file/.test(m.stdout);
    check('MUTATE=noblock turns [A] and [B] red', red, (m.stdout || '').split('\n').filter(l => /FAIL|passed/.test(l)).join(' | '));
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
