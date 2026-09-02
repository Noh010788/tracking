const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { UPLOADS_DIR } = require('./paths');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const xlsUpload = multer({ storage: multer.memoryStorage() });

const imgStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `img_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const imgUpload = multer({
  storage: imgStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    /image\/(jpeg|jpg|png|gif|webp)|video\/(mp4|webm|ogg|quicktime|x-msvideo)|application\/pdf/.test(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Images, videos, and PDF files only'));
  },
});

module.exports = {
  imgUpload,
  xlsUpload,
};
