const router = require('express').Router();
// The newest app file. Written by tools/new-version.cjs, so a push is what announces an update.
const latest = require('../config/appVersion.json');

router.get('/version', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(latest);
});

module.exports = router;
