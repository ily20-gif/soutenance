import { useState } from "react";
import {
  Thermometer,
  Droplets,
  Layers,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { useTranslation } from "react-i18next";

export function DataPrediction() {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    temperature: "",
    humidity: "",
    soilType: "",
    rainfall: "",
    cropType: "",
  });

  const [prediction, setPrediction] = useState<{
    diseaseRisk: string;
    pestRisk: string;
    waterStress: string;
    nutritionDeficit: string;
    recommendations: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await fetch("http://localhost:3000/api/predict-risk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          temperature: Number(formData.temperature),
          humidity: Number(formData.humidity),
          rainfall: Number(formData.rainfall),
          soil_type: formData.soilType,
          crop_type: formData.cropType,
        }),
      });
      if (!response.ok) {
        setError(`${t("common.error")} (${response.status})`);
        return;
      }
      const data = await response.json();
      if (data.success === false) {
        setError(data.message || t("common.error"));
        return;
      }
      setPrediction({
        diseaseRisk: data.disease_risk,
        pestRisk: data.pest_risk,
        waterStress: data.water_stress,
        nutritionDeficit: data.nutrition_deficit,
        recommendations: data.recommendations || [],
      });
    } catch (err) {
      setError(t("common.networkError"));
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ temperature: "", humidity: "", soilType: "", rainfall: "", cropType: "" });
    setPrediction(null);
    setError(null);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2">
            {t("prediction.title")}
          </h1>
          <p className="text-muted-foreground">
            {t("prediction.subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5" />
              {t("prediction.environmentalParams")}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-foreground mb-2 font-medium">
                  <Thermometer className="w-4 h-4 inline mr-2" />
                  {t("prediction.temperature")}
                </label>
                <input
                  type="number"
                  name="temperature"
                  value={formData.temperature}
                  onChange={handleChange}
                  placeholder={t("prediction.placeholder", { value: "28" })}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-foreground mb-2 font-medium">
                  <Droplets className="w-4 h-4 inline mr-2" />
                  {t("prediction.humidity")}
                </label>
                <input
                  type="number"
                  name="humidity"
                  value={formData.humidity}
                  onChange={handleChange}
                  placeholder={t("prediction.placeholder", { value: "75" })}
                  min="0"
                  max="100"
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-foreground mb-2 font-medium">
                  <Layers className="w-4 h-4 inline mr-2" />
                  {t("prediction.soilType")}
                </label>
                <select
                  name="soilType"
                  value={formData.soilType}
                  onChange={handleChange}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                  required
                >
                  <option value="">{t("prediction.selectSoilType")}</option>
                  <option value="Clay">{t("prediction.soilTypeClay")}</option>
                  <option value="Sandy">{t("prediction.soilTypeSandy")}</option>
                  <option value="Loamy">{t("prediction.soilTypeLoamy")}</option>
                  <option value="Calcareous">{t("prediction.soilTypeCalcareous")}</option>
                </select>
              </div>

              <div>
                <label className="block text-foreground mb-2 font-medium">
                  <Droplets className="w-4 h-4 inline mr-2" />
                  {t("prediction.rainfall")}
                </label>
                <input
                  type="number"
                  name="rainfall"
                  value={formData.rainfall}
                  onChange={handleChange}
                  placeholder={t("prediction.placeholder", { value: "25" })}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-foreground mb-2 font-medium">
                  {t("prediction.cropType")}
                </label>
                <select
                  name="cropType"
                  value={formData.cropType}
                  onChange={handleChange}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                  required
                >
                  <option value="">{t("prediction.selectCropType")}</option>
                  <option value="Tomato">{t("prediction.cropTomato")}</option>
                  <option value="Wheat">{t("prediction.cropWheat")}</option>
                  <option value="Corn">{t("prediction.cropCorn")}</option>
                  <option value="Potato">{t("prediction.cropPotato")}</option>
                  <option value="Grape">{t("prediction.cropGrape")}</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    {t("common.loading")}
                  </span>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    {t("prediction.predictRisk")}
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                {t("prediction.predictionResults")}
              </h3>
              {prediction && (
                <button
                  onClick={resetForm}
                  className="p-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors"
                  title={t("common.reset")}
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>

            {error && (
              <div className="mb-4 p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-sm">
                <AlertCircle className="w-4 h-4 inline mr-2" />
                {error}
              </div>
            )}

            {prediction ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: t("prediction.diseaseRisk"), value: prediction.diseaseRisk, highColor: "bg-destructive/10 border-destructive/20 text-destructive", medColor: "bg-warning/10 border-warning/20 text-warning", lowColor: "bg-success/10 border-success/20 text-success" },
                    { label: t("prediction.pestRisk"), value: prediction.pestRisk, highColor: "bg-destructive/10 border-destructive/20 text-destructive", medColor: "bg-warning/10 border-warning/20 text-warning", lowColor: "bg-success/10 border-success/20 text-success" },
                    { label: t("prediction.waterStress"), value: prediction.waterStress, highColor: "bg-destructive/10 border-destructive/20 text-destructive", medColor: "bg-warning/10 border-warning/20 text-warning", lowColor: "bg-success/10 border-success/20 text-success" },
                    { label: t("prediction.nutrientDeficiency"), value: prediction.nutritionDeficit, highColor: "bg-destructive/10 border-destructive/20 text-destructive", medColor: "bg-warning/10 border-warning/20 text-warning", lowColor: "bg-success/10 border-success/20 text-success" },
                  ].map((card, i) => {
                    const colorClass = card.value === "High" || card.value === "Critical" ? card.highColor : card.value === "Medium" ? card.medColor : card.lowColor;
                    const barColor = card.value === "High" || card.value === "Critical" ? "bg-destructive" : card.value === "Medium" ? "bg-warning" : "bg-success";
                    const barWidth = card.value === "High" || card.value === "Critical" ? 90 : card.value === "Medium" ? 55 : 20;
                    const Icon = card.value === "High" || card.value === "Critical" ? AlertCircle : card.value === "Medium" ? AlertCircle : CheckCircle;
                    return (
                      <div key={i} className={`p-4 rounded-xl border ${colorClass}`}>
                        <div className="flex items-start justify-between mb-3">
                          <p className="text-xs text-muted-foreground">{card.label}</p>
                          <Icon className="w-5 h-5 flex-shrink-0" />
                        </div>
                        <h3 className="text-lg font-bold mb-2">{card.value}</h3>
                        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${barWidth}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-5 bg-primary/10 border border-primary/20 rounded-xl">
                  <h4 className="text-foreground font-medium mb-3 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    {t("prediction.recommendedActions")}
                  </h4>
                  {prediction.recommendations.length > 0 ? (
                    <ul className="space-y-2">
                      {prediction.recommendations.map((item, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2 text-sm text-muted-foreground"
                        >
                          <span className="text-primary mt-1">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-full min-h-[300px]">
                <div className="text-center">
                  <div className="w-24 h-24 bg-muted rounded-3xl flex items-center justify-center mx-auto mb-4">
                    <TrendingUp className="w-12 h-12 text-muted-foreground" />
                  </div>
                  <p className="text-foreground font-medium mb-2">
                    {t("prediction.noPredictionYet")}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {t("prediction.noPredictionHint")}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}