const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");

const AI_YOLO_URL = "http://localhost:5101/detect";

const CLASSES = ["sain", "malade", "sol_nu", "mauvaise_herbe"];

function generateSimDetections() {
  const count = Math.floor(Math.random() * 3) + 1;
  return Array.from({ length: count }, (_, i) => {
    const cls = CLASSES[Math.floor(Math.random() * CLASSES.length)];
    const cx = 5 + Math.random() * 70;
    const cy = 5 + Math.random() * 70;
    const w = 8 + Math.random() * 25;
    const h = 8 + Math.random() * 25;
    return {
      class_name: cls,
      agriculture_label: cls,
      confidence: Math.floor(65 + Math.random() * 33),
      bbox_percent: {
        x1: +cx.toFixed(1), y1: +cy.toFixed(1),
        x2: +(cx + w).toFixed(1), y2: +(cy + h).toFixed(1),
        width_pct: +w.toFixed(1), height_pct: +h.toFixed(1),
        center_x: +(cx + w / 2).toFixed(1), center_y: +(cy + h / 2).toFixed(1),
      },
      disease_classification: cls === "malade" ? {
        label: ["Mildiou", "Oïdium", "Rouille", "Alternaria"][Math.floor(Math.random() * 4)],
        confidence: Math.floor(60 + Math.random() * 38),
      } : undefined,
    };
  });
}

exports.detectYolo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Aucune image téléchargée",
      });
    }

    const filePath = req.file.path;
    const stats = fs.statSync(filePath);
    if (stats.size === 0) {
      return res.status(400).json({
        success: false,
        message: "Fichier image vide",
      });
    }

    const formData = new FormData();
    formData.append("image", fs.createReadStream(filePath), {
      filename: req.file.originalname || "image.jpg",
      contentType: req.file.mimetype || "image/jpeg",
    });

    const response = await axios.post(AI_YOLO_URL, formData, {
      headers: formData.getHeaders(),
      timeout: 30000,
    });

    return res.json(response.data);
  } catch (error) {
    console.warn("[YOLO] Service indisponible, utilisation du mode simulation:", error.message);
    return res.json({
      success: true,
      simulated: true,
      detections: generateSimDetections(),
      ndvi: +(0.3 + Math.random() * 0.65).toFixed(3),
    });
  }
};
