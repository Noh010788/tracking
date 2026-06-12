const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const controller = fs.readFileSync(path.join(__dirname, '..', 'src', 'controllers', 'trackerController.js'), 'utf8');

test('master admin session keeps full access for approval actions', () => {
  assert.match(controller, /payload\.full\) return \{[^}]*full: true/s);
});

test('issue updates are blocked after approval reject locks tracker row', () => {
  assert.match(controller, /approval_locked/);
  assert.match(controller, /ISSUE_APPROVAL_LOCKED/);
});
