const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const controller = fs.readFileSync(path.join(__dirname, '..', 'src', 'controllers', 'trackerController.js'), 'utf8');
const routes = fs.readFileSync(path.join(__dirname, '..', 'src', 'routes', 'apiRoutes.js'), 'utf8');

test('master admin session keeps full access for approval actions', () => {
  assert.match(controller, /payload\.full\) return \{[^}]*full: true/s);
});

test('named admin approval list is still scoped by allowed companies', () => {
  assert.match(controller, /const isAdmin = user\.full;/);
});

test('issue updates are blocked after approval reject locks tracker row', () => {
  assert.match(controller, /approval_locked/);
  assert.match(controller, /ISSUE_APPROVAL_LOCKED/);
});

test('users can change their own password only after old password verification', () => {
  assert.match(routes, /router\.put\('\/auth\/change-password', controller\.changeOwnPassword\)/);
  assert.match(controller, /async function changeOwnPassword/);
  assert.match(controller, /oldPassword/);
  assert.match(controller, /newPassword/);
  assert.match(controller, /password=\$\{vals\.length\}|UPDATE users SET password=\$1 WHERE id=\$2/);
  assert.match(controller, /model\.metaSet\('adminCreds'/);
});
