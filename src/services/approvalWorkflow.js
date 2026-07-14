const APPROVAL_STATUSES = {
  SUBMIT: 'Submit',
  CRC: 'CRC',
  APPROVES: 'Approves',
  REJECTED: 'Rejected',
};

const ISSUE_FIELDS = [
  'company',
  'part',
  'priority',
  'status',
  'issueEN',
  'issueTH',
  'issueLA',
  'progress',
  'start',
  'end',
  'doneDate',
  'testDate',
  'category',
  'requester',
  'devBy',
  'fixedBy',
  'remark',
  'images',
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeIssue(input = {}) {
  const issue = {};
  for (const field of ISSUE_FIELDS) {
    if (field === 'images') {
      issue.images = Array.isArray(input.images) ? input.images : [];
    } else if (field === 'progress') {
      const n = Number.parseInt(input.progress, 10);
      issue.progress = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
    } else {
      issue[field] = String(input[field] || '').trim();
    }
  }
  issue.status = issue.status || 'PENDING';
  if (['DONE', 'COMPLETE', 'COMPLETED'].includes(issue.status.toUpperCase())) issue.progress = 100;
  return issue;
}

function buildApprovalRecord(issueInput = {}, date = todayIso()) {
  return {
    status: APPROVAL_STATUSES.SUBMIT,
    submitDate: date,
    crcDate: '',
    approvesDate: '',
    crcBy: '',
    approvesBy: '',
    trackerIssueId: null,
    issue: normalizeIssue(issueInput),
  };
}

function nextApprovalUpdate(record, nextStatus, date = todayIso(), actor = '') {
  const updated = { ...record };
  if (nextStatus === APPROVAL_STATUSES.CRC) {
    updated.status = APPROVAL_STATUSES.CRC;
    updated.crcDate = date;
    updated.crcBy = String(actor || '').trim();
  } else if (nextStatus === APPROVAL_STATUSES.APPROVES) {
    updated.status = APPROVAL_STATUSES.APPROVES;
    updated.approvesDate = date;
    updated.approvesBy = String(actor || '').trim();
  } else if (nextStatus === APPROVAL_STATUSES.SUBMIT) {
    updated.status = APPROVAL_STATUSES.SUBMIT;
    updated.submitDate = date;
  }
  return updated;
}

function buildTrackerIssuePayload(record) {
  return normalizeIssue(record.issue || {});
}

function buildRejectedTrackerIssueUpdate() {
  return {
    status: APPROVAL_STATUSES.REJECTED,
    approvalLocked: true,
  };
}

function canUseApprovalStep(user, step) {
  if (!user) return false;
  if (user.full) return true;
  if (user.role === 'admin' && step !== 'approver') return true;
  return !!(user.approvalRoles && user.approvalRoles[step]);
}

function canViewApprovalRecord(user, record) {
  if (!user) return false;
  if (user.role === 'admin' || user.full) return true;
  if (canUseApprovalStep(user, 'crc') || canUseApprovalStep(user, 'approver')) return true;
  if (!canUseApprovalStep(user, 'submitter')) return false;
  const userName = String(user.name || '').trim().toLowerCase();
  const createdBy = String(record.createdBy || record.created_by || '').trim().toLowerCase();
  const requester = String((record.issue && record.issue.requester) || '').trim().toLowerCase();
  return !!userName && (userName === createdBy || userName === requester);
}

function isApprovalOwner(user, record) {
  if (!user) return false;
  const userName = String(user.name || '').trim().toLowerCase();
  const createdBy = String(record.createdBy || record.created_by || '').trim().toLowerCase();
  const requester = String((record.issue && record.issue.requester) || '').trim().toLowerCase();
  return !!userName && (userName === createdBy || userName === requester);
}

function canEditApprovalRecord(user, record) {
  if (!user || !record) return false;
  if (record.status === APPROVAL_STATUSES.REJECTED) return false;
  if (user.full) return true;
  if (record.status === APPROVAL_STATUSES.SUBMIT) return canUseApprovalStep(user, 'submitter') && isApprovalOwner(user, record);
  if (record.status === APPROVAL_STATUSES.CRC) return canUseApprovalStep(user, 'crc');
  if (record.status === APPROVAL_STATUSES.APPROVES) return canUseApprovalStep(user, 'approver');
  return false;
}

function canDeleteApprovalRecord(user, record) {
  if (!user || !record) return false;
  if (user.full && record.status === APPROVAL_STATUSES.SUBMIT) return true;
  return record.status === APPROVAL_STATUSES.SUBMIT && canUseApprovalStep(user, 'submitter') && isApprovalOwner(user, record);
}

function canRejectApprovalRecord(user, record) {
  if (!user || !record) return false;
  if (user.full) return [APPROVAL_STATUSES.CRC, APPROVAL_STATUSES.APPROVES].includes(record.status);
  if (record.status === APPROVAL_STATUSES.CRC) return canUseApprovalStep(user, 'crc');
  if (record.status === APPROVAL_STATUSES.APPROVES) return canUseApprovalStep(user, 'approver');
  return false;
}

module.exports = {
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
  normalizeIssue,
  todayIso,
};
