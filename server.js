const { createApp } = require('./src/app');
const { initDb } = require('./src/models/trackerModel');
const telegram = require('./src/services/telegramService');

const PORT = process.env.PORT || 3005;
const app = createApp();

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Centralize Retail Issue Tracker (Postgres) -> http://localhost:${PORT}  [Telegram: ${telegram.isTelegramEnabled() ? 'ON' : 'off'}]`);
    });
  })
  .catch((e) => {
    console.error('DB init failed:', e);
    process.exit(1);
  });

module.exports = app;
