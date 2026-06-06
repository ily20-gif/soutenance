const axios = require("axios");

function computeRisk(value, thresholds) {
  if (value > thresholds.high) return "High";
  if (value > thresholds.medium) return "Medium";
  return "Low";
}

function generateFallback(data) {
  const temp = Number(data.temperature) || 25;
  const humidity = Number(data.humidity) || 60;
  const rainfall = Number(data.rainfall) || 50;

  const diseaseRisk = computeRisk((temp * humidity) / 100, { high: 70, medium: 50 });
  const pestRisk = computeRisk(humidity, { high: 80, medium: 60 });
  const waterStress = computeRisk(rainfall, { high: 80, medium: 50 });
  const nutritionDeficit = computeRisk(temp, { high: 35, medium: 28 });

  const recommendations = [];
  if (diseaseRisk === "High") recommendations.push("Apply preventive fungicide immediately");
  if (pestRisk === "High") recommendations.push("Inspect for pest activity and treat if needed");
  if (waterStress === "High") recommendations.push("Improve field drainage and reduce irrigation");
  if (nutritionDeficit === "High") recommendations.push("Apply balanced NPK fertilizer");
  if (recommendations.length === 0) recommendations.push("Continue regular monitoring");

  return {
    disease_risk: diseaseRisk,
    pest_risk: pestRisk,
    water_stress: waterStress,
    nutrition_deficit: nutritionDeficit,
    recommendations,
  };
}

exports.predictRisk = async (req, res) => {
  try {
    let flaskResult;
    try {
      const response = await axios.post(
        "http://localhost:5001/predict-risk",
        req.body,
        { timeout: 3000 }
      );
      flaskResult = response.data;
    } catch (err) {
      console.warn("[Risk] AI service unavailable, returning fallback");
      flaskResult = generateFallback(req.body);
    }
    return res.json(flaskResult);
  } catch (error) {
    console.error("[Risk] Fatal error:", error);
    res.status(500).json({ success: false, message: "Erreur lors de la prédiction des risques" });
  }
};