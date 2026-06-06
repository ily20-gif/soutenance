const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");

const AI_YOLO_URL = "http://localhost:5101/detect";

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
    if (error.code === "ECONNREFUSED") {
      return res.status(503).json({
        success: false,
        message: "Service YOLO indisponible (port 5101). Assurez-vous que yolo_service.py est démarré.",
      });
    }
    console.error("[YOLO] Error:", error.message);
    if (error.response) {
      console.error("[YOLO] AI response:", error.response.data);
    }
    return res.status(500).json({
      success: false,
      message: "Échec de la détection YOLO",
      error: error.message,
    });
  }
};
