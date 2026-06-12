const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/apiRoutes');
const { PUBLIC_DIR, UPLOADS_DIR } = require('./config/paths');

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '20mb' }));
  app.use(express.static(PUBLIC_DIR));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/api', apiRoutes);

  return app;
}

module.exports = {
  createApp,
};
