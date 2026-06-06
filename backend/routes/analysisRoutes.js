const express = require("express");
const router = express.Router();
const analysisController = require("../controllers/analysisController");

router.post("/analyses", analysisController.saveAnalysis);
router.get("/analyses", analysisController.getAnalyses);
router.get("/analyses/:id", analysisController.getAnalysisById);
router.post("/predictions", analysisController.savePrediction);
router.get("/predictions", analysisController.getPredictions);

module.exports = router;
