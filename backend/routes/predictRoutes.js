const express = require("express");
const multer = require("multer");
const path = require("path");

const { predictDisease, predictDiseaseVGG } = require("../controllers/predictController");
const { analyzeVideo } = require("../controllers/videoAnalysisController");
const { detectYolo } = require("../controllers/yoloController");


const router = express.Router();

const upload = multer({
  dest: path.join(__dirname, "..", "uploads"),
});

router.post(
  "/predict",
  upload.single("image"),
  predictDisease
);

router.post(
  "/predict-vgg",
  upload.single("image"),
  predictDiseaseVGG
);

router.post(
  "/analyze-video",
  upload.single("video"),
  analyzeVideo
);

router.post(
  "/detect-yolo",
  upload.single("image"),
  detectYolo
);

module.exports = router;