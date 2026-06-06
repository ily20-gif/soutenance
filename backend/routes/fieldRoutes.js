const express = require("express");
const router = express.Router();

const fieldController = require("../controllers/fieldController");

router.get("/", fieldController.getFields);

router.get("/zones", fieldController.getZones);

router.get("/zones/stats", fieldController.getZoneStats);

router.get("/:id", fieldController.getFieldById);

module.exports = router;