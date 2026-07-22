const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TG_CHAT = process.env.TELEGRAM_CHAT_ID || '';
const TG_EDIT_DEBOUNCE_MS = (parseInt(process.env.TELEGRAM_EDIT_DEBOUNCE_SEC || '30', 10) || 30) * 1000;

const TG_LABELS = {
  company: 'Company',
  part: 'Part',
  priority: 'Priority',
  status: 'Status',
  issueEN: 'Issue(EN)',
  issueTH: 'Issue(TH)',
  issueLA: 'Issue(LA)',
  progress: 'Progress %',
  start: 'Start',
  end: 'End',
  doneDate: 'Done',
  testDate: 'Test',
  category: 'Category',
  requester: 'Requester',
  devBy: 'Work By',
  fixedBy: 'Confirm By',
  remark: 'Remark',
  images: 'Media',
};

const editBuffer = new Map();

function tgEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function issueTitle(r) {
  return r.issue_en || r.issue_th || r.issue_la || '(no title)';
}

async function notifyTelegram(text) {
  if (!TG_TOKEN || !TG_CHAT) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: TG_CHAT, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      console.error('telegram HTTP', res.status, t.slice(0, 180));
    }
  } catch (e) {
    console.error('telegram notify failed:', e.message);
  }
}

function scheduleEditNotify(tab, id, title, changed, actor) {
  const key = `${tab}|${id}`;
  let entry = editBuffer.get(key);
  if (!entry) {
    entry = { fields: new Set(), title, actor: '', timer: null };
    editBuffer.set(key, entry);
  }
  entry.title = title;
  if (actor) entry.actor = actor;
  changed.forEach((field) => entry.fields.add(field));
  if (entry.timer) clearTimeout(entry.timer);
  entry.timer = setTimeout(() => {
    editBuffer.delete(key);
    const fields = [...entry.fields];
    if (!fields.length) return;
    notifyTelegram(`✏️ <b>Issue edited</b> #${id} · ${tgEsc(tab)}\n${tgEsc(String(entry.title || '').slice(0, 160))}\n<i>Changed:</i> ${tgEsc(fields.join(', '))}${entry.actor ? `\n<i>by:</i> ${tgEsc(entry.actor)}` : ''}`);
  }, TG_EDIT_DEBOUNCE_MS);
}

function isTelegramEnabled() {
  return !!(TG_TOKEN && TG_CHAT);
}

module.exports = {
  TG_LABELS,
  isTelegramEnabled,
  issueTitle,
  notifyTelegram,
  scheduleEditNotify,
  tgEsc,
};
