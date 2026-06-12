const SESSION_SECRET = process.env.SESSION_SECRET || process.env.TELEGRAM_BOT_TOKEN || 'issue-tracker-session-secret';
const SESSION_TTL_SECONDS = parseInt(process.env.SESSION_TTL_SECONDS || `${60 * 60 * 12}`, 10) || 60 * 60 * 12;

module.exports = {
  SESSION_SECRET,
  SESSION_TTL_SECONDS,
};
