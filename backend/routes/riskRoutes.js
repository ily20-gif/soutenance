const express = require("express");
const { predictRisk } = require("../controllers/riskController");

const router = express.Router();

router.post("/predict-risk", predictRisk);

module.exports = router;