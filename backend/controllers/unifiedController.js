const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const prisma = require("../prisma/client");
const diseases = require("../diseases.json");

exports.predictDisease = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Aucune image téléchargée" });
    }

    let flaskResult;
    try {
      const formData = new FormData();
      formData.append("image", fs.createReadStream(req.file.path));
      const response = await axios.post(
        "http://localhost:5000/predict",
        formData,
        { headers: formData.getHeaders(), timeout: 10000 },
      );
      flaskResult = response.data;
    } catch (error) {
      const isConnError = error.code === "ECONNREFUSED" || error.code === "ECONNABORTED"
        || error.cause?.code === "ECONNREFUSED";
      if (isConnError) {
        console.warn("[Unified] AI service unavailable, returning fallback");
        flaskResult = {
          disease: "Unknown",
          confidence: 0,
          severity: "Low",
          recommendations: ["Service IA temporairement indisponible. Veuillez réessayer."],
        };
      } else {
        throw error;
      }
    }

    const normalized = (flaskResult.disease || "").toLowerCase().replace(/\s+/g, "_");
    const diseaseKey = Object.keys(diseases).find(k => {
      const key = k.toLowerCase();
      return key === normalized
        || key.includes(normalized)
        || key.split("___")[1]?.includes(normalized)
        || normalized.includes(key);
    });
    const diseaseInfo = diseaseKey ? diseases[diseaseKey] : null;

    const analysis = await prisma.imageAnalysis.create({
      data: {
        fieldId: req.body.fieldId || "field-a",
        imagePath: req.file.path,
        disease: flaskResult.disease || "Unknown",
        confidence: flaskResult.confidence || 0,
        severity: flaskResult.severity || "Low",
        userId: req.body.userId || null,
      },
    });

    if (diseaseInfo && diseaseInfo.severity !== "none") {
      await prisma.detection.create({
        data: {
          label: flaskResult.disease,
          type: "Disease",
          confidence: flaskResult.confidence || 0,
          imageAnalysisId: analysis.id,
        },
      });

      await prisma.alert.create({
        data: {
          fieldId: req.body.fieldId || "field-a",
          type: "disease",
          severity: diseaseInfo.severity === "critical" ? "critical" : "high",
          title: `${diseaseInfo.nameFr || flaskResult.disease} détecté`,
          description: `${diseaseInfo.description || "Maladie détectée par analyse d'image."} Confiance: ${(flaskResult.confidence || 0).toFixed(1)}%`,
        },
      });
    }

    res.json({
      success: true,
      analysisId: analysis.id,
      disease: flaskResult.disease,
      confidence: flaskResult.confidence,
      severity: flaskResult.severity,
      diseaseInfo: diseaseInfo ? {
        name: diseaseInfo.name,
        nameFr: diseaseInfo.nameFr,
        description: diseaseInfo.description,
        symptoms: diseaseInfo.symptoms,
        treatments: diseaseInfo.treatments,
        prevention: diseaseInfo.prevention,
        severity: diseaseInfo.severity,
        affectedCrops: diseaseInfo.affectedCrops,
        monitoringFrequency: diseaseInfo.monitoringFrequency,
      } : null,
    });
  } catch (error) {
    console.error("[Unified] Predict error:", error.message);
    if (error.response) console.error("Flask error:", error.response.data);
    res.status(500).json({ success: false, message: "Échec de la prédiction" });
  }
};

exports.predictRisk = async (req, res) => {
  try {
    const { temperature, humidity, rainfall, soilType, cropType, fieldId } = req.body;

    let flaskResult;
    try {
      const response = await axios.post(
        "http://localhost:5001/predict-risk",
        { temperature, humidity, rainfall, soil_type: soilType, crop_type: cropType },
        { timeout: 10000 },
      );
      flaskResult = response.data;
    } catch (error) {
      const isConnError = error.code === "ECONNREFUSED" || error.cause?.code === "ECONNREFUSED";
      if (isConnError) {
        console.warn("[Unified] AI risk service unavailable, returning fallback");
        flaskResult = {
          disease_risk: "Medium",
          pest_risk: "Medium",
          water_stress: "Low",
          nutrition_deficit: "Low",
          recommendations: ["Surveiller régulièrement", "Maintenir l'irrigation"],
        };
      } else {
        throw error;
      }
    }

    const risk = await prisma.riskPrediction.create({
      data: {
        fieldId: fieldId || "field-a",
        temperature: parseFloat(temperature) || 0,
        humidity: parseFloat(humidity) || 0,
        rainfall: parseFloat(rainfall) || 0,
        soilType: soilType || "loamy",
        cropType: cropType || "tomato",
        diseaseRisk: flaskResult.disease_risk || "Low",
        pestRisk: flaskResult.pest_risk || "Low",
        waterStress: flaskResult.water_stress || "Low",
        nutritionDeficit: flaskResult.nutrition_deficit || "Low",
        recommendations: flaskResult.recommendations || [],
      },
    });

    const highRisks = [];
    if (flaskResult.disease_risk === "High" || flaskResult.disease_risk === "Critical") highRisks.push("maladie");
    if (flaskResult.pest_risk === "High" || flaskResult.pest_risk === "Critical") highRisks.push("parasitaire");

    if (highRisks.length > 0) {
      const severity = flaskResult.disease_risk === "Critical" || flaskResult.pest_risk === "Critical" ? "critical" : "high";
      await prisma.alert.create({
        data: {
          fieldId: fieldId || "field-a",
          type: "risk",
          severity,
          title: `Risque ${severity} de risque ${highRisks.join(" et ")}`,
          description: `Prédiction environnementale: risque ${flaskResult.disease_risk} de maladie, risque ${flaskResult.pest_risk} parasitaire. Temp: ${temperature}°C, Humidité: ${humidity}%`,
        },
      });
    }

    res.json({
      success: true,
      riskId: risk.id,
      diseaseRisk: flaskResult.disease_risk,
      pestRisk: flaskResult.pest_risk,
      waterStress: flaskResult.water_stress,
      nutritionDeficit: flaskResult.nutrition_deficit,
      recommendations: flaskResult.recommendations,
    });
  } catch (error) {
    console.error("[Unified] Risk prediction error:", error.message);
    res.status(500).json({ success: false, message: "Échec de la prédiction des risques" });
  }
};

exports.liveDetect = async (req, res) => {
  try {
    const { zone, label, type, confidence, missionId, fieldId, temperature, humidity, ndvi } = req.body;

    const telemetry = await prisma.telemetryFrame.create({
      data: {
        missionId: missionId || "mission-01",
        zone: zone || "A-1",
        batteryPct: req.body.batteryPct || 100,
        altitudeM: req.body.altitudeM || 50,
        temperatureC: temperature || 25,
        humidityPct: humidity || 60,
        windKmh: req.body.windKmh || 10,
        speedKmh: req.body.speedKmh || 15,
        ndvi: ndvi || 0.5,
        zoneStatus: req.body.zoneStatus || "Healthy",
      },
    });

    if (label && type) {
      const detection = await prisma.detection.create({
        data: {
          label,
          type,
          confidence: confidence || 0,
          telemetryFrameId: telemetry.id,
          zoneId: req.body.zoneId || null,
        },
      });

      const isCritical = (type === "Disease" && confidence >= 75) || (ndvi !== undefined && ndvi < 0.3);
      if (isCritical) {
        await prisma.alert.create({
          data: {
            fieldId: fieldId || "field-a",
            type: type === "Disease" ? "disease" : "pest",
            severity: confidence >= 85 ? "critical" : "high",
            title: `${label} détecté en ${zone || "zone inconnue"}`,
            description: `Détection par drone: ${label} (${type}) avec ${confidence}% de confiance. NDVI: ${ndvi || "N/A"}`,
          },
        });
      }
    }

    res.json({ success: true, telemetryId: telemetry.id });
  } catch (error) {
    console.error("[Unified] Live detect error:", error.message);
    res.status(500).json({ success: false, message: "Échec de l'enregistrement de la détection" });
  }
};

exports.getDiseaseInfo = (req, res) => {
  const { diseaseKey } = req.params;
  const key = Object.keys(diseases).find(
    k => k.toLowerCase() === diseaseKey.toLowerCase()
      || k.toLowerCase().includes(diseaseKey.toLowerCase().replace(/\s+/g, "_"))
  );
  if (!key) {
    return res.status(404).json({ success: false, message: "Maladie non trouvée" });
  }
  res.json({ success: true, diseaseKey: key, ...diseases[key] });
};

exports.getAllDiseases = (req, res) => {
  res.json({ success: true, diseases });
};
