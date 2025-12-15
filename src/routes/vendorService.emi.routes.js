const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/vendorService.emi.controller');

router.post('/add-service', ctrl.addService);
router.post('/get-services', ctrl.getServices);

module.exports = router;
