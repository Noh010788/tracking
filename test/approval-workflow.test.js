const test = require('node:test');
const assert = require('node:assert/strict');

const {
  APPROVAL_STATUSES,
  buildApprovalRecord,
  buildTrackerIssuePayload,
  buildRejectedTrackerIssueUpdate,
  canDeleteApprovalRecord,
  canEditApprovalRecord,
  canRejectApprovalRecord,
  canViewApprovalRecord,
  canUseApprovalStep,
  nextApprovalUpdate,
} = require('../src/services/approvalWorkflow');

test('buildApprovalRecord starts new requests at Submit with issue-tracker fields', () => {
  const record = buildApprovalRecord({
    company: 'LOD',
    tab: 'Supply Chain',
    part: 'PR PO',
    priority: 'Urgent',
    status: 'PENDING',
    progress: 35,
    issueEN: 'Need approval',
    issueTH: '',
    issueLA: '',
    start: '2026-06-12',
    end: '',
    doneDate: '',
    testDate: '',
    category: 'Change Request',
    requester: 'Souphanith',
    devBy: '',
    fixedBy: '',
    remark: 'Approval first',
  }, '2026-06-12');

  assert.equal(record.status, APPROVAL_STATUSES.SUBMIT);
  assert.equal(record.submitDate, '2026-06-12');
  assert.equal(record.crcDate, '');
  assert.equal(record.approvesDate, '');
  assert.equal(record.issue.company, 'LOD');
  assert.equal(record.issue.issueEN, 'Need approval');
  assert.equal(record.issue.progress, 35);
});

test('nextApprovalUpdate moves records through CRC and Approves dates', () => {
  const submitted = buildApprovalRecord({ issueEN: 'A' }, '2026-06-12');
  const crc = nextApprovalUpdate(submitted, APPROVAL_STATUSES.CRC, '2026-06-13', 'CRC User');
  const approved = nextApprovalUpdate(crc, APPROVAL_STATUSES.APPROVES, '2026-06-14', 'Approver User');

  assert.equal(crc.status, APPROVAL_STATUSES.CRC);
  assert.equal(crc.crcDate, '2026-06-13');
  assert.equal(crc.crcBy, 'CRC User');
  assert.equal(approved.status, APPROVAL_STATUSES.APPROVES);
  assert.equal(approved.approvesDate, '2026-06-14');
  assert.equal(approved.approvesBy, 'Approver User');
});

test('buildTrackerIssuePayload sends approved data to tracker without approval-only fields', () => {
  const approved = nextApprovalUpdate(
    nextApprovalUpdate(buildApprovalRecord({ company: 'LOD', tab: 'Store', issueEN: 'Approved issue', progress: 60 }, '2026-06-12'), APPROVAL_STATUSES.CRC, '2026-06-13'),
    APPROVAL_STATUSES.APPROVES,
    '2026-06-14',
  );
  const payload = buildTrackerIssuePayload(approved);

  assert.equal(payload.company, 'LOD');
  assert.equal(payload.issueEN, 'Approved issue');
  assert.equal(payload.progress, 60);
  assert.equal(payload.tab, undefined);
  assert.equal(payload.submitDate, undefined);
  assert.equal(payload.crcDate, undefined);
  assert.equal(payload.approvesDate, undefined);
});

test('buildRejectedTrackerIssueUpdate rejects and locks the tracker issue', () => {
  assert.deepEqual(buildRejectedTrackerIssueUpdate(), {
    status: 'Rejected',
    approvalLocked: true,
  });
});

test('canUseApprovalStep accepts master admin or matching approval role only', () => {
  assert.equal(canUseApprovalStep({ role: 'admin', full: true }, 'approver'), true);
  assert.equal(canUseApprovalStep({ role: 'admin', approvalRoles: { crc: true } }, 'approver'), false);
  assert.equal(canUseApprovalStep({ role: 'admin', approvalRoles: {} }, 'submitter'), true);
  assert.equal(canUseApprovalStep({ role: 'admin', approvalRoles: {} }, 'crc'), true);
  assert.equal(canUseApprovalStep({ approvalRoles: { submitter: true } }, 'submitter'), true);
  assert.equal(canUseApprovalStep({ approvalRoles: { submitter: true } }, 'crc'), false);
  assert.equal(canUseApprovalStep({ approvalRoles: { crc: true } }, 'approver'), false);
  assert.equal(canUseApprovalStep({ approvalRoles: { crc: true, approver: true } }, 'approver'), true);
});

test('canViewApprovalRecord limits submitters to their own requests', () => {
  const own = { createdBy: 'Noy', issue: { requester: 'Noy' } };
  const other = { createdBy: 'Da', issue: { requester: 'Da' } };
  const submitter = { name: 'Noy', approvalRoles: { submitter: true } };

  assert.equal(canViewApprovalRecord(submitter, own), true);
  assert.equal(canViewApprovalRecord(submitter, other), false);
  assert.equal(canViewApprovalRecord({ name: 'CRC', approvalRoles: { crc: true } }, other), true);
  assert.equal(canViewApprovalRecord({ name: 'Approver', approvalRoles: { approver: true } }, other), true);
  assert.equal(canViewApprovalRecord({ role: 'admin' }, other), true);
});

test('approval edit delete reject permissions follow role and status rules', () => {
  const submit = { status: APPROVAL_STATUSES.SUBMIT, createdBy: 'Noy', issue: { requester: 'Noy' } };
  const crc = { status: APPROVAL_STATUSES.CRC, createdBy: 'Noy', issue: { requester: 'Noy' } };
  const approves = { status: APPROVAL_STATUSES.APPROVES, createdBy: 'Noy', issue: { requester: 'Noy' } };
  const rejected = { status: APPROVAL_STATUSES.REJECTED, createdBy: 'Noy', issue: { requester: 'Noy' } };
  const submitter = { name: 'Noy', approvalRoles: { submitter: true } };
  const crcUser = { name: 'CRC User', approvalRoles: { crc: true } };
  const approver = { name: 'Approver User', approvalRoles: { approver: true } };
  const fullAdmin = { role: 'admin', full: true };

  assert.equal(canEditApprovalRecord(submitter, submit), true);
  assert.equal(canDeleteApprovalRecord(submitter, submit), true);
  assert.equal(canRejectApprovalRecord(submitter, submit), false);
  assert.equal(canEditApprovalRecord(submitter, crc), false);

  assert.equal(canEditApprovalRecord(crcUser, crc), true);
  assert.equal(canRejectApprovalRecord(crcUser, crc), true);
  assert.equal(canDeleteApprovalRecord(crcUser, crc), false);
  assert.equal(canRejectApprovalRecord(crcUser, approves), false);

  assert.equal(canEditApprovalRecord(approver, approves), true);
  assert.equal(canRejectApprovalRecord(approver, approves), true);
  assert.equal(canDeleteApprovalRecord(approver, approves), false);
  assert.equal(canRejectApprovalRecord(approver, crc), false);

  assert.equal(canEditApprovalRecord(fullAdmin, rejected), false);
});
