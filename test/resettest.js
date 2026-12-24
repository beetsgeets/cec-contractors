// Password recovery, end to end: starts the real server on a throwaway database
// with a fake mail service, and does what a person (or an attacker) would do.
//   node test/resettest.js
const { spawn } = require('child_process');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const assert = require('assert/strict');
const Database = require('better-sqlite3');

const PORT = 3177, MAIL = 3178, base = `http://localhost:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cec-reset-'));
const inbox = [];
const mail = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { inbox.push(JSON.parse(b)); r.end('{}'); }); });

// A browser: keeps cookies, sends the form's hidden token.
class Browser {
  constructor(ip = '10.0.0.1') { this.jar = {}; this.ip = ip; }
  async go(url, form, headers = {}) {
    const h = { 'X-Forwarded-For': this.ip, Cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers };
    const opt = { headers: h, redirect: 'manual' };
    if (form) { opt.method = 'POST'; h['Content-Type'] = 'application/x-www-form-urlencoded'; opt.body = new URLSearchParams({ _csrf: this.csrf, ...form }); }
    const r = await fetch(url.startsWith('http') ? url : base + url, opt);
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar[kv.slice(0, i)] = kv.slice(i + 1); }
    const text = await r.text();
    const m = text.match(/name="_csrf" value="([^"]+)"/); if (m) this.csrf = m[1];
    return { status: r.status, text, to: r.headers.get('location'), headers: r.headers };
  }
  async login(email, password) { await this.go('/admin/login'); return this.go('/admin/login', { email, password }); }
  async forgot(email, headers) { await this.go('/admin/forgot'); return this.go('/admin/forgot', { email }, headers); }
  async signedIn() { return (await this.go('/admin')).status === 200; }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const linkIn = m => m.text.match(/\/admin\/reset\/[\w-]+/)[0];
let n = 0; const ok = (name) => { n++; console.log('ok', n, name); };

(async () => {
  await new Promise(r => mail.listen(MAIL, r));
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NODE_ENV: 'development', PORT, DATA_DIR: dir, SITE_URL: 'https://ceccontractors.com', RESEND_API_KEY: 'fake', RESEND_URL: `http://localhost:${MAIL}/`, INDEXNOW: 'off' } });
  let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
  try {
    for (let i = 0; i < 300 && !log.includes('listening'); i++) await wait(100);
    const db = new Database(path.join(dir, 'cec.sqlite'));
    const EMAIL = 'matt@example.com', OLD = 'old-password-1', NEW = 'new-password-2';
    const phone = new Browser(); await phone.go('/admin/setup'); await phone.go('/admin/setup', { name: 'Matt', email: EMAIL, password: OLD });
    assert(await phone.signedIn());
    const login = await new Browser().go('/admin/login'); assert(login.text.includes('/admin/forgot')); ok('sign-in page links to recovery');

    const pc = new Browser('10.0.0.2');
    const known = await pc.forgot(EMAIL.toUpperCase(), { 'X-Forwarded-Host': 'evil.example' });
    await wait(300);
    assert.equal(inbox.length, 1); assert.deepEqual(inbox[0].to, [EMAIL]);
    assert(inbox[0].text.includes('https://ceccontractors.com/admin/reset/') && !JSON.stringify(inbox[0]).includes('evil')); ok('link is emailed to the owner, always on the real address');
    const unknown = await new Browser('10.0.0.3').forgot('stranger@example.com'); await wait(300);
    assert.equal(inbox.length, 1); assert.equal(unknown.status, known.status); assert.equal(unknown.text, known.text); ok('unknown email: same page, no email sent');
    const link = linkIn(inbox[0]); const token = link.split('/').pop();
    assert(!JSON.stringify(db.prepare('SELECT * FROM password_resets').all()).includes(token)); assert(!log.includes(token)); ok('link code is not in the database or the log');

    assert(await phone.signedIn()); assert.equal((await new Browser().login(EMAIL, OLD)).status, 302); ok('asking for a link changes nothing by itself');
    const page = await pc.go(link); assert.equal(page.status, 200); assert.equal(page.headers.get('referrer-policy'), 'no-referrer'); assert.equal(page.headers.get('cache-control'), 'no-store');
    assert.equal((await pc.go(link, { password: 'short', again: 'short' })).status, 422);
    assert.equal((await pc.go(link, { password: NEW, again: NEW + 'x' })).status, 422); ok('short or mismatched passwords are refused, link still good');
    assert.equal((await pc.go(link, { _csrf: 'wrong', password: NEW, again: NEW })).status, 403); ok('forged form is refused');

    await pc.go(link); const done = await pc.go(link, { password: NEW, again: NEW });
    assert.equal(done.to, '/admin/settings'); assert(await pc.signedIn()); ok('new password saved and signed in');
    assert(!(await phone.signedIn())); assert.equal((await phone.go('/')).status, 200); ok('every other device is signed out, public site still loads for it');
    assert.equal((await new Browser().login(EMAIL, OLD)).status, 401); assert.equal((await new Browser().login(EMAIL, NEW)).status, 302); ok('old password dead, new one works');
    const again = new Browser(); await again.go('/admin/login'); assert.equal((await again.go(link)).status, 410); assert.equal((await again.go(link, { password: 'third-password', again: 'third-password' })).status, 410); ok('link works once');
    await wait(300); assert.equal(inbox.length, 2); assert(/was changed/.test(inbox[1].subject)); ok('owner is told the password changed');

    await pc.forgot(EMAIL); await wait(200); const l2 = linkIn(inbox.at(-1)); await pc.forgot(EMAIL); await wait(200); const l3 = linkIn(inbox.at(-1)); assert.notEqual(l2, l3);
    let before = inbox.length; await pc.forgot(EMAIL); await wait(200); assert.equal(inbox.length, before); ok('no more than 3 emails an hour to one person');
    db.prepare("UPDATE password_resets SET created=datetime('now','-61 minutes') WHERE used_at IS NULL AND token_hash=(SELECT token_hash FROM password_resets WHERE used_at IS NULL LIMIT 1)").run();
    const st = [(await again.go(l2)).status, (await again.go(l3)).status].sort(); assert.deepEqual(st, [200, 410]); ok('link expires after an hour');
    db.prepare("UPDATE password_resets SET created=datetime('now') WHERE used_at IS NULL").run();
    await pc.go(l3); await pc.go(l3, { password: NEW, again: NEW }); assert.equal((await again.go(l2)).status, 410); ok('using one link cancels the others');

    const spam = new Browser('10.9.9.9'); let last; for (let i = 0; i < 11; i++) last = await spam.forgot(`x${i}@example.com`); assert.equal(last.status, 429); ok('one address can only ask 10 times an hour');
    const locked = new Browser('10.8.8.8'); for (let i = 0; i < 8; i++) await locked.login(EMAIL, 'wrong-wrong'); assert.equal((await locked.login(EMAIL, NEW)).status, 429);
    db.prepare("DELETE FROM password_resets").run(); await locked.forgot(EMAIL); await wait(200); const l4 = linkIn(inbox.at(-1)); await locked.go(l4); assert.equal((await locked.go(l4, { password: NEW, again: NEW })).status, 302); assert(await locked.signedIn()); ok('recovery gets you in even when you are locked out');
    console.log(`\nAll ${n} checks passed.`);
  } finally { srv.kill(); mail.close(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error('FAIL', e); process.exitCode = 1; });
