const prisma = require("../prisma/client");
const path = require("path");
const fs = require("fs");

const diseasesData = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "diseases.json"), "utf-8")
);

function getDiseaseInfo(diseaseName) {
  const diseaseNames = Object.keys(diseasesData);
  const info = diseasesData[diseaseName];
  if (info) return info;
  const normalized = diseaseNames.find((k) => k.toLowerCase() === diseaseName.toLowerCase());
  if (normalized) return diseasesData[normalized];
  const partial = diseaseNames.find(
    (k) => k.toLowerCase().includes(diseaseName.toLowerCase()) ||
           diseaseName.toLowerCase().includes(k.toLowerCase())
  );
  if (partial) return diseasesData[partial];
  return null;
}

exports.saveAnalysis = async (req, res) => {
  try {
    const { fieldId, imagePath, disease, confidence, severity, treatments, detection } = req.body;

    console.log("SAVE ANALYSIS:", req.body);
    
    const analysis = await prisma.imageAnalysis.create({
      data: {
        fieldId,
        imagePath,
        disease,
        confidence,
        severity,
        treatments: treatments || undefined,
        detection: detection
          ? {
              create: {
                label: detection.label || disease,
                type: detection.type || "Disease",
                confidence: detection.confidence || confidence,
              },
            }
          : undefined,
      },
      include: { detection: true },
    });
    res.json(analysis);
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAnalyses = async (req, res) => {
  try {
    const { fieldId, limit } = req.query;
    const analyses = await prisma.imageAnalysis.findMany({
      where: fieldId ? { fieldId } : undefined,
      orderBy: { createdAt: "desc" },
      take: Number(limit) || 50,
      include: { detection: true },
    });

    const enriched = analyses.map((a) => {
      const diseaseInfo = getDiseaseInfo(a.disease);
      return {
        ...a,
        diseaseInfo: diseaseInfo
          ? {
              name: diseaseInfo.name,
              nameFr: diseaseInfo.nameFr,
              description: diseaseInfo.description,
              symptoms: diseaseInfo.symptoms,
              causes: diseaseInfo.causes,
              prevention: diseaseInfo.prevention,
              recovery: diseaseInfo.recovery || [],
              monitoringFrequency: diseaseInfo.monitoringFrequency || "Every 7 days",
              severity: diseaseInfo.severity,
              affectedCrops: diseaseInfo.affectedCrops,
            }
          : null,
      };
    });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAnalysisById = async (req, res) => {
  try {
    const analysis = await prisma.imageAnalysis.findUnique({
      where: { id: req.params.id },
      include: { detection: true, field: { select: { id: true, name: true } } },
    });
    if (!analysis) return res.status(404).json({ success: false, message: "Analysis not found" });
    const diseaseInfo = getDiseaseInfo(analysis.disease);
    res.json({
      ...analysis,
      diseaseInfo: diseaseInfo
        ? {
            name: diseaseInfo.name,
            nameFr: diseaseInfo.nameFr,
            description: diseaseInfo.description,
            symptoms: diseaseInfo.symptoms,
            causes: diseaseInfo.causes,
            prevention: diseaseInfo.prevention,
            recovery: diseaseInfo.recovery || [],
            monitoringFrequency: diseaseInfo.monitoringFrequency || "Every 7 days",
            severity: diseaseInfo.severity,
            affectedCrops: diseaseInfo.affectedCrops,
          }
        : null,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.savePrediction = async (req, res) => {
  try {
    const {
      fieldId, temperature, humidity, rainfall,
      soilType, cropType, diseaseRisk, pestRisk,
      waterStress, nutritionDeficit, recommendations,
    } = req.body;
    const prediction = await prisma.riskPrediction.create({
      data: { fieldId, temperature, humidity, rainfall, soilType, cropType, diseaseRisk, pestRisk, waterStress, nutritionDeficit, recommendations },
    });
    res.json(prediction);
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPredictions = async (req, res) => {
  try {
    const { fieldId, limit } = req.query;
    const predictions = await prisma.riskPrediction.findMany({
      where: fieldId ? { fieldId } : undefined,
      orderBy: { createdAt: "desc" },
      take: Number(limit) || 50,
      include: { field: { select: { id: true, name: true } } },
    });
    res.json(predictions);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
