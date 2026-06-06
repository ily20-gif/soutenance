const express = require("express");
const router = express.Router();
const droneController = require("../controllers/droneController");

router.post("/drone/missions", droneController.createMission);
router.get("/drone/missions", droneController.getMissions);
router.get("/drone/missions/active", droneController.getActiveMission);
router.post("/drone/telemetry", droneController.saveTelemetry);
router.get("/drone/telemetry", droneController.getTelemetry);

module.exports = router;
