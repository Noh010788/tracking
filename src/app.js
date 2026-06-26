const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/apiRoutes');
const { PUBLIC_DIR, UPLOADS_DIR } = require('./config/paths');

const XLSX_BROWSER_BUNDLE = require.resolve('xlsx/dist/xlsx.full.min.js');

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '20mb' }));
  app.get('/vendor/xlsx.full.min.js', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(XLSX_BROWSER_BUNDLE);
  });
  app.use(express.static(PUBLIC_DIR));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/api', apiRoutes);

  return app;
}

module.exports = {
  createApp,
};
