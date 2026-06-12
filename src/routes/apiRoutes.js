const express = require('express');
const controller = require('../controllers/trackerController');
const { imgUpload, xlsUpload } = require('../config/uploads');

const router = express.Router();

router.get('/health', controller.health);
router.get('/data', controller.getData);
router.get('/export/dashboard.xlsx', controller.exportDashboard);

router.put('/options', controller.updateOptions);

router.post('/tabs', controller.createTab);
router.put('/tabs/:name', controller.renameTab);
router.delete('/tabs/:name', controller.deleteTab);

router.get('/issues/:tab', controller.getIssues);
router.post('/issues/:tab', controller.createIssue);
router.put('/issues/:tab/:id', controller.updateIssue);
router.delete('/issues/:tab/:id', controller.deleteIssue);
router.post('/issues/:tab/:id/images', imgUpload.array('images', 20), controller.addIssueImages);
router.delete('/issues/:tab/:id/images/:filename', controller.deleteIssueImage);

router.post('/import/:tab', xlsUpload.single('file'), controller.importIssues);

router.post('/auth/login', controller.login);
router.get('/auth/session', controller.getSession);
router.post('/auth/logout', controller.logout);
router.put('/auth/password', controller.updatePassword);
router.get('/auth/credentials', controller.getCredentials);

router.get('/users', controller.listUsers);
router.post('/users', controller.createUser);
router.put('/users/:id', controller.updateUser);
router.delete('/users/:id', controller.deleteUser);

router.get('/telegram/test', controller.testTelegram);

module.exports = router;
