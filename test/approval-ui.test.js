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
  assert.match(html, /id="ap-progress"/);
  assert.match(html, /id="ap-requester"/);
  assert.match(html, /id="ap-requester"[^>]*readonly/);
  assert.match(html, /currentUser\.name/);
  assert.match(html, /id="ar_submitter"/);
  assert.match(html, /id="ar_crc"/);
  assert.match(html, /id="ar_approver"/);
  assert.match(html, /\/api\/approvals/);
});

test('tracker UI exposes editable progress percent for incomplete tasks', () => {
  assert.match(html, /Progress %/);
  assert.match(html, /key:'progress'/);
  assert.match(html, /function changeIssueProgress/);
  assert.match(html, /function isCompleteStatus/);
  assert.match(html, /id="f-progress"/);
  assert.match(html, /class="progress-input"/);
});

test('tracker inline date picker anchors to its cell and flips to fit the viewport', () => {
  assert.match(html, /id="inlineDatePicker"[^>]*role="dialog"/);
  assert.match(html, /function openInlineDatePicker\(id,field,uid\)/);
  assert.equal((html.match(/function openInlineDatePicker\(/g) || []).length, 1);
  assert.doesNotMatch(html, /function openInlineDatePicker\(uid\)/);
  assert.match(html, /const rect=trigger\.getBoundingClientRect\(\)/);
  assert.match(html, /below>=height\?rect\.bottom\+gap:above>=height\?rect\.top-height-gap/);
  assert.match(html, /function selectInlineDate\(iso\)/);
  assert.match(html, /aria-label="Month" onchange="setInlineDateMonth\(this\.value\)"/);
  assert.match(html, /aria-label="Year" onchange="setInlineDateYear\(this\.value\)"/);
  assert.match(html, /function setInlineDateMonth\(month\)/);
  assert.match(html, /function setInlineDateYear\(year\)/);
  assert.match(html, /selectInlineDate\(''\)/);
  assert.match(html, /selectInlineDate\(todayInlineIso\(\)\)/);
  assert.match(html, /onclick="openInlineDatePicker\(\$\{id\},'\$\{field\}','\$\{uid\}'\)"/);
});

test('manage options configures default progress for each status', () => {
  assert.match(html, /statusProgress/);
  assert.match(html, /status-progress-setting/);
  assert.match(html, /function setStatusProgress/);
  assert.match(html, /function configuredStatusProgress/);
  assert.match(html, /applyStatusProgressToInput\('f-status','f-progress'\)/);
  assert.match(html, /row\.progress=configuredStatusProgress\(status\)/);
});

test('user permissions support select all per action column', () => {
  for (const permission of ['read', 'create', 'write', 'delete']) {
    assert.match(html, new RegExp(`id="p_all_${permission}"`));
  }
  assert.match(html, /function toggleAllTabPerms\(permission,checked\)/);
  assert.match(html, /function syncAllTabPerms\(permission\)/);
  assert.match(html, /header\.indeterminate=/);
  assert.match(html, /class="modal modal-lg users-modal"/);
  assert.match(html, /#permTable\{table-layout:fixed;min-width:680px\}/);
});

test('company permissions support select all visible companies', () => {
  assert.match(html, /id="cp_all"/);
  assert.match(html, /function toggleAllCompanyPerms\(checked\)/);
  assert.match(html, /function syncAllCompanyPerms\(\)/);
  assert.match(html, /onchange="syncAllCompanyPerms\(\)"/);
});

test('user-facing assignment labels use Work By and Confirm By everywhere', () => {
  assert.match(html, />Work By</);
  assert.match(html, />Confirm By</);
  assert.match(html, /Top Work By/);
  assert.match(html, /Top Confirm By/);
  assert.doesNotMatch(html, />Dev By</);
  assert.doesNotMatch(html, />Fixed By</);
});

test('approval submit page supports media attachments', () => {
  assert.match(html, /id="approvalFileInput"/);
  assert.match(html, /id="approvalMediaGrid"/);
  assert.match(html, /function renderApprovalMedia/);
  assert.match(html, /function uploadApprovalMedia/);
  assert.match(html, /\/api\/approvals\/\$\{id\}\/images/);
  assert.match(html, /<th style="width:90px">Media<\/th>/);
});

test('approval submit modal lets users choose the target tab', () => {
  assert.match(html, /id="ap-tab"/);
  assert.match(html, /function approvalSubmitTabs/);
  assert.match(html, /function onApprovalCompanyChange/);
  assert.match(html, /function onApprovalTabChange/);
  assert.match(html, /body:JSON\.stringify\(\{tab:document\.getElementById\('ap-tab'\)\.value,issue\}\)/);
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

test('login page lets users change their own password with the old password', () => {
  assert.match(html, /id="loginChangePassword"/);
  assert.match(html, /id="cp-old-pass"/);
  assert.match(html, /id="cp-new-pass"/);
  assert.match(html, /id="cp-confirm-pass"/);
  assert.match(html, /function submitOwnPasswordChange/);
  assert.match(html, /\/api\/auth\/change-password/);
});

test('login page avoids external render-blocking assets on first load', () => {
  assert.doesNotMatch(html, /fonts\.googleapis\.com/);
  assert.doesNotMatch(html, /cdnjs\.cloudflare\.com/);
  assert.match(html, /src="\/vendor\/xlsx\.full\.min\.js"/);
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

test('approval summary includes rejected status', () => {
  assert.match(html, /id="approvalStats"/);
  assert.match(html, /counts=\{Submit:0,CRC:0,Approves:0,Rejected:0\}/);
  assert.match(html, /counts\.Rejected\|\|0/);
  assert.match(html, /statCard\('Rejected',counts\.Rejected\|\|0/);
});

test('approval summary cards support multi status filtering', () => {
  assert.match(html, /let approvalStatusFilters=new Set\(\)/);
  assert.match(html, /function toggleApprovalStatusFilter\(status\)/);
  assert.match(html, /approvalStatusFilters\.has\(status\)/);
  assert.match(html, /approvalStatusFilters\.delete\(status\)/);
  assert.match(html, /approvalStatusFilters\.add\(status\)/);
  assert.match(html, /approvalRows\.filter\(r=>approvalStatusFilters\.has\(r\.status\)\)/);
  assert.match(html, /onclick="toggleApprovalStatusFilter\('\$\{status\}'\)"/);
  assert.match(html, /approval-stat \$\{approvalStatusFilters\.has\(status\)\?'active':''\}/);
});

test('topbar logo only shows Task Tracker and returns to tracker page', () => {
  assert.match(html, /<div class="logo" onclick="openTrackerPage\(\)"[^>]*>Task Tracker<\/div>/);
  assert.doesNotMatch(html, /<div class="logo"[^>]*>CENTRALIZE/);
});

test('approval menu is text next to Task Tracker and renamed Submit Issue', () => {
  assert.match(html, /<div class="topbar-left">/);
  assert.match(html, /<div class="logo" onclick="openTrackerPage\(\)"[^>]*>Task Tracker<\/div>\s*<div class="logo topbar-link" onclick="openApprovalPage\(\)"[^>]*>Submit Issue<\/div>/);
  assert.doesNotMatch(html, /<button class="tbtn" onclick="openApprovalPage\(\)">✓ Approval<\/button>/);
});

test('approval page keeps labels in English and only issue column follows language', () => {
  assert.match(html, /function approvalText\(key\)/);
  assert.match(html, /id="approvalTitle"/);
  assert.match(html, /approvalText\('issue'\)/);
  assert.match(html, /lang==='th'\?issue\.issueTH/);
  assert.match(html, /lang==='la'\?issue\.issueLA/);
  assert.doesNotMatch(html, /function updateApprovalLanguage\(\)/);
  assert.doesNotMatch(html, /updateApprovalLanguage\(\)/);
  assert.match(html, /approvalTitle">✓ Approval Process<\/div>/);
  assert.match(html, /approvalSubmitBtn"[^>]*>\+ Submit Approval<\/button>/);
  assert.match(html, /approvalSummaryTitle">Summary<\/div>/);
  assert.match(html, /approvalText\(key\)\{\s*if\(key==='issue'\)/);
  assert.doesNotMatch(html, /ขั้นตอนอนุมัติ/);
  assert.doesNotMatch(html, /ຂະບວນການອະນຸມັດ/);
});

test('approval page does not show a back to tracker button', () => {
  assert.doesNotMatch(html, /id="approvalBackBtn"/);
  assert.doesNotMatch(html, /<button class="btn"[^>]*>↩ Task Tracker<\/button>/);
});

test('approval table headers stay in English for every selected language', () => {
  assert.match(html, /<th>Company<\/th><th>Tab<\/th><th>Status<\/th>/);
  assert.match(html, /<th>Reason<\/th><th>\$\{approvalText\('issue'\)\}<\/th><th>Requester<\/th><th>Tracker<\/th>/);
  assert.doesNotMatch(html, /approvalText\('company'\)/);
  assert.doesNotMatch(html, /approvalText\('status'\)/);
  assert.doesNotMatch(html, /approvalText\('reason'\)/);
  assert.doesNotMatch(html, /approvalText\('requester'\)/);
});
