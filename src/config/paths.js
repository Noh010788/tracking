const path = require('path');

const ROOT_DIR = path.join(__dirname, '..', '..');
const DATA_FILE = path.join(ROOT_DIR, 'data.json');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');

module.exports = {
  ROOT_DIR,
  DATA_FILE,
  PUBLIC_DIR,
  UPLOADS_DIR,
};
