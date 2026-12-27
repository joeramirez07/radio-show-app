// backend/routes/schedule.js
const router = require('express').Router();
const ctrl = require('../controllers/scheduleController');

router.get('/weekly', ctrl.weekly);
router.get('/now-playing', ctrl.nowPlaying);
router.get('/today', ctrl.today);
router.get('/up-next', ctrl.upNext);

module.exports = router;
