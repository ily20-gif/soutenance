const express = require("express");
const multer = require("multer");
const { predictDisease, liveDetect, getDiseaseInfo, getAllDiseases } = require("../controllers/unifiedController");

const router = express.Router();

const upload = multer({ dest: "uploads/" });

router.post("/predict", upload.single("image"), predictDisease);
router.post("/live-detect", liveDetect);
router.get("/disease/:diseaseKey", getDiseaseInfo);
router.get("/diseases", getAllDiseases);

module.exports = router;
