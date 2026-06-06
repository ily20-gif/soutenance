const express = require("express");
const router = express.Router();

const telemetryController = require("../controllers/telemetryController");
const fieldController = require("../controllers/fieldController");

router.get("/latest", telemetryController.getLatestTelemetry);

router.get("/fields", fieldController.getFields);
router.get("/fields/:id", fieldController.getFieldById);

router.get("/zones", fieldController.getZones);

module.exports = router;