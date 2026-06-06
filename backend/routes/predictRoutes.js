const express = require("express");
const multer = require("multer");

const { predictDisease, predictDiseaseVGG } = require("../controllers/predictController");


const router = express.Router();

const upload = multer({
  dest: "uploads/",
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


module.exports = router;