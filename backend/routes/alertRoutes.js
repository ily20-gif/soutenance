const express = require("express");
const router = express.Router();
const alertController = require("../controllers/alertController");

router.get("/alerts", alertController.getAlerts);
router.post("/alerts", alertController.createAlert);
router.patch("/alerts/:id/resolve", alertController.resolveAlert);

module.exports = router;
