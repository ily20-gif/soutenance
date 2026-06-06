const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");

const AI_VIDEO_URL = "http://localhost:5100/analyze-video";

exports.analyzeVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Aucune vidéo téléchargée",
      });
    }

    const filePath = req.file.path;
    const stats = fs.statSync(filePath);
    if (stats.size === 0) {
      return res.status(400).json({
        success: false,
        message: "Fichier vidéo vide",
      });
    }

    const fps = parseInt(req.query.fps) || 1;

    const formData = new FormData();
    formData.append("video", fs.createReadStream(filePath), {
      filename: req.file.originalname || "video.mp4",
      contentType: req.file.mimetype || "video/mp4",
    });

    const response = await axios.post(
      `${AI_VIDEO_URL}?fps=${fps}`,
      formData,
      {
        headers: formData.getHeaders(),
        timeout: 300000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      }
    );

    return res.json(response.data);
  } catch (error) {
    if (error.code === "ECONNREFUSED") {
      return res.status(503).json({
        success: false,
        message: "Service d'analyse vidéo AI indisponible (port 5100). Assurez-vous que video_analysis.py est démarré.",
      });
    }
    console.error("[VideoAnalysis] Error:", error.message);
    if (error.response) {
      console.error("[VideoAnalysis] AI response:", error.response.data);
    }
    return res.status(500).json({
      success: false,
      message: "Échec de l'analyse vidéo",
      error: error.message,
    });
  }
};
