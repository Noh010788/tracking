const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createSessionToken,
  verifySessionToken,
  parseCookies,
  sessionCookie,
  clearSessionCookie,
} = require('../auth-session');

test('createSessionToken and verifySessionToken round-trip a payload', () => {
  const token = createSessionToken({ id: 1, name: 'Admin', role: 'admin' }, 'secret', 60);
  const payload = verifySessionToken(token, 'secret');

  assert.equal(payload.id, 1);
  assert.equal(payload.name, 'Admin');
  assert.equal(payload.role, 'admin');
});

test('verifySessionToken rejects tampered tokens', () => {
  const token = createSessionToken({ id: 1, name: 'Admin' }, 'secret', 60);
  const parts = token.split('.');
  parts[0] = Buffer.from(JSON.stringify({ id: 2, name: 'Other', exp: Math.floor(Date.now() / 1000) + 60 })).toString('base64url');

  assert.equal(verifySessionToken(parts.join('.'), 'secret'), null);
});

test('parseCookies extracts named cookies', () => {
  assert.deepEqual(parseCookies('a=1; cr_session=abc%20123; theme=dark'), {
    a: '1',
    cr_session: 'abc 123',
    theme: 'dark',
  });
});

test('sessionCookie and clearSessionCookie use secure httpOnly settings', () => {
  assert.match(sessionCookie('abc'), /cr_session=abc/);
  assert.match(sessionCookie('abc'), /HttpOnly/);
  assert.match(sessionCookie('abc'), /SameSite=Lax/);
  assert.match(clearSessionCookie(), /Max-Age=0/);
});
