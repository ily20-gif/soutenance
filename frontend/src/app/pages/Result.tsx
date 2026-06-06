import { useEffect, useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  CheckCircle,
  AlertTriangle,
  ArrowLeft,
  Droplets,
  Sun,
  Bug,
  Sprout,
  Download,
  Share2,
  TrendingUp,
  Shield,
  Activity,
  Calendar,
  Info,
  AlertCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";

type Treatment = {
  title: string;
  description: string;
};

type DiseaseInfo = {
  name: string;
  nameFr: string;
  description: string;
  symptoms: string[];
  treatments: Treatment[];
  prevention: string[];
  severity: string;
  affectedCrops: string[];
  monitoringFrequency: string;
  causes?: string[];
  recovery?: string[];
};

type Recommendation = {
  severity: string;
  category: string;
  description: string;
  recommendations: string[];
  fertilizer: string;
  watering: string;
};

type ResultState = {
  disease: string;
  confidence: number;
  image: string;
  analysisId?: string;
  diseaseInfo?: DiseaseInfo;
};

export function Result() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const result = location.state as ResultState | undefined;

  const navKeyRef = useRef(location.key);
  const [fetchedInfo, setFetchedInfo] = useState<DiseaseInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [loadingReco, setLoadingReco] = useState(true);

  useEffect(() => {
    navKeyRef.current = location.key;
    setFetchedInfo(null);
    setRecommendation(null);
    setLoadingInfo(true);
    setLoadingReco(true);

    if (result?.diseaseInfo) {
      setFetchedInfo(result.diseaseInfo);
      setLoadingInfo(false);
    }
    if (!result?.disease) {
      setLoadingInfo(false);
      setLoadingReco(false);
      return;
    }

    const fetchKey = result.disease.toLowerCase().replace(/\s+/g, "_");
    fetch(`http://localhost:3000/api/disease/${encodeURIComponent(fetchKey)}`)
      .then((r) => r.json())
      .then((data) => {
        if (navKeyRef.current !== location.key) return;
        if (data.success) {
          setFetchedInfo(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (navKeyRef.current === location.key) setLoadingInfo(false);
      });

    fetch(`http://localhost:3000/api/recommendation/${encodeURIComponent(result.disease)}`)
      .then((r) => r.json())
      .then((data) => {
        if (navKeyRef.current !== location.key) return;
        setRecommendation(data);
      })
      .catch(() => {})
      .finally(() => {
        if (navKeyRef.current === location.key) setLoadingReco(false);
      });
  }, [location.key]);

  if (!result) {
    return (
      <div className="p-4 lg:p-8 bg-background min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <p className="text-foreground font-medium text-lg">{t("result.noData")}</p>
          <button onClick={() => navigate("/upload")} className="mt-4 px-6 py-3 bg-primary text-primary-foreground rounded-xl">
            {t("result.backToUpload")}
          </button>
        </div>
      </div>
    );
  }

  const diseaseInfo = result.diseaseInfo ?? fetchedInfo;

  const confidence = result.confidence ?? 0;
  const isHealthyClass = result.disease.toLowerCase().includes("healthy");
  const healthyPercent = Math.max(0, Math.min(100, isHealthyClass ? confidence : 100 - confidence));
  const diseasedPercent = Math.max(0, Math.min(100, isHealthyClass ? 100 - confidence : confidence));

  const severity =
    confidence > 80 ? t("common.high") : confidence > 50 ? t("common.medium") : t("common.low");

  const healthStatus = confidence > 80
    ? { bg: "bg-destructive/10 border-destructive/20", color: "#ef4444", label: severity }
    : confidence > 50
      ? { bg: "bg-warning/10 border-warning/20", color: "#f59e0b", label: severity }
      : { bg: "bg-success/10 border-success/20", color: "#22c55e", label: severity };

  const StatusIcon = isHealthyClass ? CheckCircle : AlertTriangle;

  const hasDiseaseInfo = !!(diseaseInfo && (diseaseInfo.description || diseaseInfo.symptoms?.length));

  const riskLevel =
    confidence > 80
      ? t("result.requiresAttention")
      : confidence > 50
        ? t("result.monitorClosely")
        : t("result.continueMonitoring");

  const treatments = diseaseInfo?.treatments ?? [
    {
      icon: Sprout,
      title: t("result.removeInfected"),
      description: t("result.removeInfectedDesc"),
    },
    {
      icon: Droplets,
      title: t("result.applyFungicide"),
      description: t("result.applyFungicideDesc"),
    },
    {
      icon: Sun,
      title: t("result.improveAirCirculation"),
      description: t("result.improveAirCirculationDesc"),
    },
    {
      icon: Bug,
      title: t("result.monitorRegularly"),
      description: t("result.monitorRegularlyDesc"),
    },
  ];

  const treatmentIcons = [Sprout, Droplets, Sun, Bug];

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-6xl mx-auto">
        <button
          onClick={() => navigate("/upload")}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          {t("result.backToUpload")}
        </button>

        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2">
            {t("result.title")}
          </h1>
          <p className="text-muted-foreground">
            {t("result.subtitle")}
          </p>
        </div>

        <div className={`p-6 rounded-xl border-2 mb-6 transition-all ${healthStatus.bg}`}>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-start gap-4">
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center`}
                style={{ backgroundColor: `${healthStatus.color}20` }}>
                <StatusIcon className="w-8 h-8" style={{ color: healthStatus.color }} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  {t("result.detectionResult")}
                </p>
                <h2 className="text-2xl lg:text-3xl text-foreground font-bold mb-2">
                  {result.disease}
                </h2>
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    <span className="text-sm text-muted-foreground">
                      {t("result.confidenceLabel")}{" "}
                      <span className="text-primary font-semibold">
                        {confidence.toFixed(2)}%
                      </span>
                    </span>
                  </div>
                  <div className="px-3 py-1 rounded-full text-sm font-medium"
                    style={{
                      backgroundColor: `${healthStatus.color}20`,
                      color: healthStatus.color,
                    }}>
                    {healthStatus.label}
                  </div>
                  <div className="px-3 py-1 bg-muted rounded-full text-sm font-medium text-foreground">
                    {t("result.severityLabel", { level: severity })}
                  </div>
                </div>
                {diseaseInfo?.description && (
                  <p className="text-sm text-muted-foreground mt-2 max-w-xl">
                    {diseaseInfo.description}
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = result.image; a.download = `agrism-${result.disease.replace(/\s+/g, "-")}.png`;
                  a.click();
                }}
                className="p-3 bg-card hover:bg-muted rounded-xl transition-colors border border-border"
              >
                <Download className="w-5 h-5" />
              </button>
              <button
                onClick={() => {
                  if (navigator.share) navigator.share({ title: result.disease, text: `Détection: ${result.disease} (${confidence.toFixed(1)}%)`, url: window.location.href });
                  else navigator.clipboard.writeText(window.location.href);
                }}
                className="p-3 bg-card hover:bg-muted rounded-xl transition-colors border border-border"
              >
                <Share2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <h3 className="text-foreground font-semibold mb-4">
              {t("result.analyzedImage")}
            </h3>
            <div className="aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-primary/20 to-accent/20 mb-4">
              <img
                src={result.image}
                alt="Analyzed Plant"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 24 24' fill='none' stroke='%23999' stroke-width='2'%3E%3Cpath d='M21 12a9 9 0 1 1-9-9'/%3E%3C/svg%3E";
                }}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {t("result.detectedAt")} {new Date(Date.now()).toLocaleString()}
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <h3 className="text-foreground font-semibold mb-4">
              {t("result.detectionMetrics")}
            </h3>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-sm text-muted-foreground">
                    {t("result.confidenceScore")}
                  </span>
                  <span className="text-sm font-medium text-primary">
                    {confidence.toFixed(2)}%
                  </span>
                </div>
                <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-accent transition-all"
                    style={{ width: `${diseasedPercent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-3">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-muted-foreground">{t("result.healthyPercent")}</span>
                  </div>
                  <span className="font-medium text-green-600">{healthyPercent.toFixed(1)}%</span>
                </div>
                <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-green-400 to-green-600 rounded-full transition-all" style={{ width: `${healthyPercent}%` }} />
                </div>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-red-500" />
                    <span className="text-muted-foreground">{t("result.diseasedPercent")}</span>
                  </div>
                  <span className="font-medium text-red-600">{diseasedPercent.toFixed(1)}%</span>
                </div>
                <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-red-400 to-red-600 rounded-full transition-all" style={{ width: `${diseasedPercent}%` }} />
                </div>
              </div>

            <div className="flex items-center justify-center gap-8 py-6">
              <div className="relative flex flex-col items-center">
                <svg width="80" height="80" viewBox="0 0 36 36" className="transform -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="hsl(var(--muted))" strokeWidth="2.5" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeDasharray={`${healthyPercent}, 100`} strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold text-foreground">{healthyPercent.toFixed(0)}%</span>
                  <span className="text-xs text-muted-foreground">{t("result.healthyLeaf")}</span>
                </div>
              </div>
              <div className="relative flex flex-col items-center">
                <svg width="80" height="80" viewBox="0 0 36 36" className="transform -rotate-90">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="hsl(var(--muted))" strokeWidth="2.5" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke={confidence >= 80 ? "#ef4444" : confidence >= 50 ? "#f59e0b" : "#ef4444"} strokeWidth="2.5" strokeDasharray={`${diseasedPercent}, 100`} strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold text-foreground">{diseasedPercent.toFixed(0)}%</span>
                  <span className="text-xs text-muted-foreground">{result.disease.length > 12 ? t("result.diseasedLeaf") : result.disease}</span>
                </div>
              </div>
            </div>

            {diseaseInfo?.symptoms && diseaseInfo.symptoms.length > 0 && (
              <div className="p-4 bg-destructive/5 border border-destructive/10 rounded-xl mt-4">
                <p className="text-sm text-muted-foreground mb-2 font-medium">
                  {t("result.symptoms")}
                </p>
                <ul className="space-y-1">
                  {diseaseInfo.symptoms.map((s, i) => (
                    <li key={i} className="text-sm text-foreground flex items-start gap-2">
                      <AlertTriangle className="w-3 h-3 text-destructive mt-0.5 flex-shrink-0" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            </div>
          </div>
        </div>

        <div className="bg-card p-6 rounded-xl border border-border shadow-sm mb-6">
          <h3 className="text-foreground font-semibold mb-4">
            {t("result.healthyVsDiseased")}
          </h3>
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-success" />
                  <span className="text-sm font-medium text-foreground">{t("result.healthyLeaf")}</span>
                </div>
                <span className="text-sm font-bold text-success">{healthyPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full h-4 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-green-400 to-green-600 transition-all duration-500 rounded-full"
                  style={{ width: `${healthyPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  <span className="text-sm font-medium text-foreground">{t("result.diseasedLeaf")}</span>
                </div>
                <span className="text-sm font-bold text-destructive">{diseasedPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full h-4 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-400 to-red-600 transition-all duration-500 rounded-full"
                  style={{ width: `${diseasedPercent}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 bg-success/10 border border-success/20 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="w-5 h-5 text-success" />
                  <span className="font-medium text-foreground text-sm">{t("result.healthyLeaf")}</span>
                </div>
                <ul className="space-y-1">
                  {(diseaseInfo && diseaseInfo.severity === "none" ? [] : t<string[]>("result.healthyTraits", { returnObjects: true })).map((trait, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <CheckCircle className="w-3 h-3 text-success mt-0.5 flex-shrink-0" />
                      {trait}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  <span className="font-medium text-foreground text-sm">{t("result.diseasedLeaf")}</span>
                </div>
                <ul className="space-y-1">
                  {t<string[]>("result.diseasedTraits", { returnObjects: true }).map((trait, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <AlertTriangle className="w-3 h-3 text-destructive mt-0.5 flex-shrink-0" />
                      {trait}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {diseaseInfo?.prevention && diseaseInfo.prevention.length > 0 && (
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm mb-6">
            <h3 className="text-foreground font-semibold mb-4">
              {t("result.prevention")}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {diseaseInfo.prevention.map((item, i) => (
                <div key={i} className="flex items-start gap-2 p-3 bg-muted rounded-xl">
                  <CheckCircle className="w-4 h-4 text-success mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-card p-6 rounded-xl border border-border shadow-sm mb-6">
          <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
            <Sprout className="w-5 h-5 text-primary" />
            {t("result.treatmentPlan")}
          </h3>
          {loadingInfo || loadingReco ? (
            <div className="text-center py-8 text-muted-foreground">{t("common.loading")}</div>
          ) : (
            <div className="space-y-4">
              {recommendation && (
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="px-3 py-1 bg-primary/10 text-primary text-sm font-medium rounded-full">
                    {recommendation.category}
                  </span>
                  <span className={`px-3 py-1 text-sm font-medium rounded-full ${
                    recommendation.severity === "Critical" ? "bg-red-100 text-red-700" :
                    recommendation.severity === "High" ? "bg-orange-100 text-orange-700" :
                    recommendation.severity === "Medium" ? "bg-yellow-100 text-yellow-700" :
                    "bg-green-100 text-green-700"
                  }`}>
                    {recommendation.severity}
                  </span>
                </div>
              )}
              {recommendation?.description && (
                <p className="text-sm text-muted-foreground mb-4 pb-4 border-b border-border">
                  {recommendation.description}
                </p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(recommendation?.recommendations ?? []).length > 0
                  ? recommendation.recommendations.map((rec, i) => {
                      const icons = [Sprout, Droplets, Sun, Bug, CheckCircle, AlertTriangle];
                      const Icon = icons[i % icons.length];
                      return (
                        <div key={i} className="p-4 bg-muted rounded-xl hover:bg-muted/80 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                              <Icon className="w-6 h-6 text-primary" />
                            </div>
                            <div className="flex-1">
                              <h4 className="text-foreground font-medium mb-1">
                                {t("result.recommendation")} {i + 1}
                              </h4>
                              <p className="text-sm text-muted-foreground">{rec}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  : treatments.map((treatment, index) => {
                      const Icon = treatmentIcons[index % treatmentIcons.length];
                      return (
                        <div key={index} className="p-4 bg-muted rounded-xl hover:bg-muted/80 transition-colors">
                          <div className="flex items-start gap-3">
                            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                              <Icon className="w-6 h-6 text-primary" />
                            </div>
                            <div>
                              <h4 className="text-foreground font-medium mb-1">{treatment.title}</h4>
                              <p className="text-sm text-muted-foreground">{treatment.description}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                }
              </div>
              {recommendation && (
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border mt-4">
                  <div className="p-3 bg-muted rounded-xl flex items-center gap-3">
                    <Droplets className="w-5 h-5 text-blue-500" />
                    <div>
                      <p className="text-xs text-muted-foreground">{t("result.watering")}</p>
                      <p className="text-sm font-medium text-foreground">{recommendation.watering}</p>
                    </div>
                  </div>
                  <div className="p-3 bg-muted rounded-xl flex items-center gap-3">
                    <Sprout className="w-5 h-5 text-green-500" />
                    <div>
                      <p className="text-xs text-muted-foreground">{t("result.fertilizer")}</p>
                      <p className="text-sm font-medium text-foreground">{recommendation.fertilizer}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {diseaseInfo?.description && (
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm mb-6">
            <h3 className="text-foreground font-semibold mb-2">About {result.disease}</h3>
            <p className="text-muted-foreground leading-relaxed">{diseaseInfo.description}</p>

            {diseaseInfo?.symptoms && diseaseInfo.symptoms.length > 0 && (
              <div className="mt-4">
                <h4 className="text-foreground font-medium mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-destructive" />
                  Symptoms
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {diseaseInfo.symptoms.map((s, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <span className="text-destructive mt-1">•</span>
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {diseaseInfo?.causes && diseaseInfo.causes.length > 0 && (
              <div className="mt-4">
                <h4 className="text-foreground font-medium mb-2 flex items-center gap-2">
                  <Info className="w-4 h-4 text-warning" />
                  Causes
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {diseaseInfo.causes.map((c, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <span className="text-warning mt-1">•</span>
                      <span>{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {diseaseInfo?.prevention && diseaseInfo.prevention.length > 0 && (
            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
                <Shield className="w-5 h-5 text-success" />
                Prevention Tips
              </h3>
              <ul className="space-y-3">
                {diseaseInfo.prevention.map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <CheckCircle className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {diseaseInfo?.recovery && diseaseInfo.recovery.length > 0 && (
            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-primary" />
                Recovery Guidance
              </h3>
              <ul className="space-y-3">
                {diseaseInfo.recovery.map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <TrendingUp className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {!hasDiseaseInfo && (
          <div className="bg-warning/10 border border-warning/20 p-4 rounded-xl mb-6 flex items-start gap-3">
            <Info className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground">
              {t("result.noSpecificRecommendations")}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4">
          <button
            onClick={() => navigate("/upload")}
            className="flex-1 py-4 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all shadow-md hover:shadow-lg font-medium"
          >
            {t("result.analyzeAnother")}
          </button>
          <button
            onClick={() => navigate("/history")}
            className="flex-1 py-4 bg-card border border-border text-foreground rounded-xl hover:bg-muted transition-all font-medium"
          >
            {t("result.viewHistory")}
          </button>
          <button
            onClick={() => {
              const pw = window.open("", "_blank");
              if (!pw) return;
              const tratamientos = diseaseInfo?.treatments ?? treatments;
              const treatmentsHtml = tratamientos.length > 0
                ? '<div class="section"><h2>Traitements Recommandés</h2><ul>' +
                  tratamientos.map(t => '<li><strong>' + t.title + '</strong>: ' + t.description + '</li>').join("") +
                  '</ul></div>'
                : '';
              const preventionHtml = diseaseInfo?.prevention
                ? '<div class="section"><h2>Prévention</h2><ul>' +
                  diseaseInfo.prevention.map(p => '<li>' + p + '</li>').join("") +
                  '</ul></div>'
                : '';
              const html = '<html><head><title>Rapport AGRISM - ' + result.disease + '</title>' +
                '<style>body{font-family:Arial,sans-serif;padding:40px;color:#333}' +
                'h1{color:#166534;border-bottom:2px solid #166534;padding-bottom:10px}' +
                '.section{margin:20px 0;padding:15px;background:#f9fafb;border-radius:8px}' +
                '.label{color:#666;font-size:12px;text-transform:uppercase}' +
                '.value{font-size:18px;font-weight:bold}' +
                '.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
                '.badge{display:inline-block;padding:4px 12px;border-radius:12px;background:#ef4444;color:#fff;font-size:12px}' +
                '.bar-bg{width:100%;height:12px;background:#e5e7eb;border-radius:6px;margin:4px 0}' +
                '.bar{height:100%;border-radius:6px}' +
                'footer{margin-top:30px;font-size:11px;color:#999;border-top:1px solid #ddd;padding-top:10px}' +
                '</style></head><body>' +
                '<h1>Rapport d\'Analyse AGRISM</h1>' +
                '<p>Généré le ' + new Date().toLocaleDateString("fr-FR") + ' à ' + new Date().toLocaleTimeString("fr-FR") + '</p>' +
                '<div class="section">' +
                '<h2>Résultat de la Détection</h2>' +
                '<div class="grid">' +
                '<div><div class="label">Maladie</div><div class="value">' + result.disease + '</div></div>' +
                '<div><div class="label">Confiance</div><div class="value">' + confidence.toFixed(1) + '%</div></div>' +
                '<div><div class="label">Sévérité</div><div class="badge">' + (confidence > 80 ? "Élevée" : confidence > 50 ? "Moyenne" : "Faible") + '</div></div>' +
                '<div><div class="label">Date</div><div class="value">' + new Date().toLocaleString("fr-FR") + '</div></div>' +
                '</div>' +
                '<div style="margin-top:15px">' +
                '<div class="label">Comparaison Sain vs Malade</div>' +
                '<div style="margin:8px 0"><span style="color:#16a34a">Sain: ' + healthyPercent.toFixed(1) + '%</span>' +
                '<div class="bar-bg"><div class="bar" style="width:' + healthyPercent + '%;background:linear-gradient(90deg,#4ade80,#16a34a)"></div></div></div>' +
                '<div style="margin:8px 0"><span style="color:#dc2626">Malade: ' + diseasedPercent.toFixed(1) + '%</span>' +
                '<div class="bar-bg"><div class="bar" style="width:' + diseasedPercent + '%;background:linear-gradient(90deg,#f87171,#dc2626)"></div></div></div>' +
                '</div>' +
                '</div>' +
                treatmentsHtml +
                preventionHtml +
                '<footer>Généré par AGRISM — Système de Surveillance Agricole Intelligent</footer>' +
                '</body></html>';
              pw.document.write(html);
              pw.document.close(); pw.focus();
              setTimeout(() => pw.print(), 500);
            }}
            className="flex-1 py-4 bg-secondary text-secondary-foreground rounded-xl hover:bg-secondary/90 transition-all shadow-md font-medium"
          >
            {t("result.downloadReport")}
          </button>
        </div>
      </div>
    </div>
  );
}
