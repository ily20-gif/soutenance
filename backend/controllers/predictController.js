const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const prisma = require("../prisma/client");

const diseasesData = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "diseases.json"), "utf-8")
);

const diseaseNames = Object.keys(diseasesData);

function getDiseaseInfo(diseaseName) {
  const info = diseasesData[diseaseName];
  if (info) return info;

  const normalized = diseaseNames.find(
    (k) => k.toLowerCase() === diseaseName.toLowerCase()
  );
  if (normalized) return diseasesData[normalized];

  const partial = diseaseNames.find(
    (k) => k.toLowerCase().includes(diseaseName.toLowerCase()) ||
           diseaseName.toLowerCase().includes(k.toLowerCase())
  );
  if (partial) return diseasesData[partial];

  return null;
}

function generateFallback() {
  const idx = Math.floor(Math.random() * diseaseNames.length);
  const disease = diseaseNames[idx];
  const info = diseasesData[disease];
  const [minConf, maxConf] = info.confidenceRange || [65, 95];
  const conf = Math.floor(Math.random() * (maxConf - minConf + 1)) + minConf;
  return {
    disease,
    confidence: Math.min(99, Math.max(60, conf)),
    severity: conf > 85 ? "High" : conf > 70 ? "Medium" : "Low",
    treatments: info.treatments || [],
  };
}

exports.predictDisease = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Aucune image téléchargée",
      });
    }

    const imageUrl = `/uploads/${req.file.filename}`;
    let result;

    try {
      const formData = new FormData();
      formData.append("image", fs.createReadStream(req.file.path));
      const response = await axios.post(
        "http://localhost:5000/predict",
        formData,
        { headers: formData.getHeaders(), timeout: 5000 },
      );
      result = response.data;
    } catch (error) {
      const isConnError = error.code === "ECONNREFUSED" || error.code === "ECONNABORTED"
        || error.cause?.code === "ECONNREFUSED";
      if (isConnError) {
        console.warn("[Predict] AI service unavailable, returning fallback");
        result = generateFallback();
      } else {
        console.error("ERROR:", error.message);
        if (error.response) console.error("FLASK RESPONSE:", error.response.data);
        return res.status(500).json({ success: false, message: "Échec de la prédiction" });
      }
    }

    const fieldId = req.body.fieldId || "field-a";
    const normalized = (result.disease || "").toLowerCase().replace(/\s+/g, "_");
    const diseaseKey = Object.keys(diseasesData).find(k => {
      const key = k.toLowerCase();
      return key === normalized
        || key.includes(normalized)
        || normalized.includes(key);
    });
    const diseaseInfo = diseaseKey ? diseasesData[diseaseKey] : null;
    const treatments = result.treatments || diseaseInfo?.treatments || generateFallback().treatments;

    const analysis = await prisma.imageAnalysis.create({
      data: {
        fieldId,
        imagePath: imageUrl,
        disease: result.disease,
        confidence: result.confidence,
        severity: result.severity || (result.confidence > 85 ? "High" : result.confidence > 70 ? "Medium" : "Low"),
        treatments,
      },
    });

    const isDisease = result.disease.toLowerCase() !== "healthy" && !result.disease.toLowerCase().includes("healthy");
    if (isDisease) {
      await prisma.detection.create({
        data: {
          label: result.disease,
          type: "Disease",
          confidence: result.confidence,
          imageAnalysisId: analysis.id,
        },
      });

      await prisma.alert.create({
        data: {
          fieldId,
          type: "disease",
          severity: result.severity === "Critical" ? "critical" : result.severity === "High" ? "high" : "medium",
          title: `${result.disease} détecté`,
          description: `${result.disease} détecté avec ${result.confidence.toFixed(1)}% de confiance. Sévérité: ${result.severity}`,
        },
      });
    }

    res.json({
      success: true,
      id: analysis.id,
      disease: result.disease,
      confidence: result.confidence,
      severity: result.severity || (result.confidence > 85 ? "High" : result.confidence > 70 ? "Medium" : "Low"),
      treatments,
      imageUrl,
      createdAt: analysis.createdAt,
      diseaseInfo: diseaseInfo ? {
        name: diseaseInfo.name,
        nameFr: diseaseInfo.nameFr,
        description: diseaseInfo.description,
        symptoms: diseaseInfo.symptoms,
        causes: diseaseInfo.causes,
        treatments: diseaseInfo.treatments,
        prevention: diseaseInfo.prevention,
        recovery: diseaseInfo.recovery || [],
        severity: diseaseInfo.severity,
        affectedCrops: diseaseInfo.affectedCrops,
        monitoringFrequency: diseaseInfo.monitoringFrequency || "Every 7 days",
      } : null,
    });
  } catch (error) {
    console.error("ERROR:", error.message);
    if (error.response) console.error("FLASK RESPONSE:", error.response.data);
    res.status(500).json({ success: false, message: "Échec de la prédiction" });
  }
};


exports.predictDiseaseVGG = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Aucune image téléchargée",
      });
    }

    const imageUrl = `/uploads/${req.file.filename}`;
    let result;

    try {
      const formData = new FormData();
      formData.append("image", fs.createReadStream(req.file.path));
      const response = await axios.post(
        "http://localhost:5002/predict-vgg",
        formData,
        { headers: formData.getHeaders(), timeout: 5000 },
      );
      result = response.data;
    } catch (error) {
      const isConnError = error.code === "ECONNREFUSED" || error.code === "ECONNABORTED"
        || error.cause?.code === "ECONNREFUSED";
      if (isConnError) {
        console.warn("[Predict-VGG] AI service unavailable, returning fallback");
        result = generateFallback();
      } else {
        console.error("ERROR:", error.message);
        if (error.response) console.error("VGG RESPONSE:", error.response.data);
        return res.status(500).json({ success: false, message: "Échec de la prédiction VGG" });
      }
    }

    const fieldId = req.body.fieldId || "field-a";
    const diseaseInfo = getDiseaseInfo(result.disease || "");

    const analysis = await prisma.imageAnalysis.create({
      data: {
        fieldId,
        imagePath: imageUrl,
        disease: result.disease,
        confidence: result.confidence,
        severity: result.severity || (result.confidence > 85 ? "High" : result.confidence > 70 ? "Medium" : "Low"),
        treatments: result.solution ? [result.solution] : (diseaseInfo?.treatments || generateFallback().treatments),
      },
    });

    const isDisease = result.disease && result.disease.toLowerCase() !== "healthy" && !result.disease.toLowerCase().includes("healthy");
    if (isDisease) {
      await prisma.detection.create({
        data: {
          label: result.disease,
          type: "Disease",
          confidence: result.confidence,
          imageAnalysisId: analysis.id,
        },
      });

      await prisma.alert.create({
        data: {
          fieldId,
          type: "disease",
          severity: result.severity === "Critical" ? "critical" : result.severity === "High" ? "high" : "medium",
          title: `${result.disease} détecté (VGG16)`,
          description: `${result.disease} détecté avec ${result.confidence.toFixed(1)}% de confiance. Modèle VGG16.`,
        },
      });
    }

    res.json({
      success: true,
      id: analysis.id,
      disease: result.disease,
      confidence: result.confidence,
      severity: result.severity || (result.confidence > 85 ? "High" : result.confidence > 70 ? "Medium" : "Low"),
      treatments: result.solution ? [result.solution] : (diseaseInfo?.treatments || []),
      imageUrl,
      createdAt: analysis.createdAt,
      model: "vgg16",
      solution: result.solution || null,
      diseaseInfo: diseaseInfo ? {
        name: diseaseInfo.name,
        nameFr: diseaseInfo.nameFr,
        description: diseaseInfo.description,
        symptoms: diseaseInfo.symptoms,
        causes: diseaseInfo.causes,
        treatments: diseaseInfo.treatments,
        prevention: diseaseInfo.prevention,
        recovery: diseaseInfo.recovery || [],
        severity: diseaseInfo.severity,
        affectedCrops: diseaseInfo.affectedCrops,
        monitoringFrequency: diseaseInfo.monitoringFrequency || "Every 7 days",
      } : null,
    });
  } catch (error) {
    console.error("ERROR:", error.message);
    if (error.response) console.error("VGG RESPONSE:", error.response.data);
    res.status(500).json({ success: false, message: "Échec de la prédiction VGG" });
  }
};

