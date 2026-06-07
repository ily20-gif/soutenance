const express = require("express");
const multer = require("multer");
const path = require("path");
const { predictDisease, liveDetect, getDiseaseInfo, getAllDiseases } = require("../controllers/unifiedController");

const router = express.Router();

const upload = multer({ dest: path.join(__dirname, "..", "uploads") });

router.post("/predict", upload.single("image"), predictDisease);
router.post("/live-detect", liveDetect);
router.get("/disease/:diseaseKey", getDiseaseInfo);
router.get("/diseases", getAllDiseases);

module.exports = router;
