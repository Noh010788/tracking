const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');

test('approval UI exposes page, issue detail fields, and approval role checkboxes', () => {
  assert.match(html, /openApprovalPage/);
  assert.match(html, /id="approvalView"/);
  assert.match(html, /CRC By/);
  assert.match(html, /Approves By/);
  assert.match(html, /openApprovalEditModal/);
  assert.match(html, /deleteApproval/);
  assert.match(html, /openRejectApprovalModal/);
  assert.match(html, /id="rejectReason"/);
  assert.match(html, /id="approvalModal"/);
  assert.match(html, /id="ap-issueEN"/);
  assert.match(html, /id="ap-requester"/);
  assert.match(html, /id="ap-requester"[^>]*readonly/);
  assert.match(html, /currentUser\.name/);
  assert.match(html, /id="ar_submitter"/);
  assert.match(html, /id="ar_crc"/);
  assert.match(html, /id="ar_approver"/);
  assert.match(html, /\/api\/approvals/);
});

test('application requires the full login page before showing the tracker shell', () => {
  assert.match(html, /id="loginPage"/);
  assert.match(html, /id="appShell" class="app-shell locked"/);
  assert.match(html, /function updateLoginGate/);
  assert.match(html, /submitLoginPage/);
});

test('login page does not show the brand eyebrow above the title', () => {
  assert.doesNotMatch(html, /class="login-brand"/);
});

test('tracker UI treats rejected approval issues as read only', () => {
  assert.match(html, /function isIssueLocked/);
  assert.match(html, /function canWriteIssue/);
  assert.match(html, /function applyApprovalLocksToIssues/);
  assert.match(html, /const selectDisabled=canWrite\?'':' disabled'/);
  assert.match(html, /row\.status='Rejected'/);
  assert.match(html, /function optionListWithValue/);
  assert.match(html, /trackerIssueId/);
  assert.match(html, /approvalLocked/);
  assert.match(html, /Issue ນີ້ Reject ແລ້ວ ເປັນ read only/);
});
test('approval rejected rows do not show edit actions', () => {
  assert.match(html, /row\.status==='Rejected'\)return false/);
  assert.match(html, /const editBtn=canEditApprovalRow\(r\)\?/);
});
