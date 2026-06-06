import { useEffect, useState, useRef, useCallback } from "react";
import {
  Video,
  Camera,
  Play,
  Pause,
  Maximize,
  Minimize,
  Download,
  Radio,
  MapPin,
  Thermometer,
  Wind,
  Eye,
  AlertTriangle,
  CheckCircle,
  Printer,
  TrendingUp,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

type DroneData = {
  timestamp: string;
  zone: string;
  battery_pct: number;
  altitude_m: number;
  temperature_c: number;
  humidity_pct: number;
  wind_kmh: number;
  speed_kmh: number;
  zone_status: string;
  ndvi: number;
  detection: {
    label: string;
    type: string;
    confidence: number;
  } | null;
};

type Detection = {
  id: number;
  type: string;
  name: string;
  confidence: number;
  zone: string;
  status: string;
  x: number;
  y: number;
};

const VIDEO_URL = "https://assets.mixkit.co/videos/822/822-1080.mp4";

const FETCH_INTERVAL = 1500;

export function LiveMonitoring() {
  const { t } = useTranslation();
  const [isPlaying, setIsPlaying] = useState(true);
  const [showDetections, setShowDetections] = useState(true);
  const [droneData, setDroneData] = useState<DroneData | null>(null);
  const [history, setHistory] = useState<DroneData[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(async () => {
      try {
        const response = await fetch("http://localhost:3000/api/trame");
        const data = await response.json();
        setDroneData(data);
        setHistory((prev) => [...prev.slice(-180), data]);
      } catch {
        console.warn("Failed to fetch drone data");
      }
    }, FETCH_INTERVAL);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const detections: Detection[] = droneData?.detection
    ? [{
        id: history.length,
        type: droneData.detection.type,
        name: droneData.detection.label,
        confidence: droneData.detection.confidence,
        zone: droneData.zone,
        status: droneData.zone_status === "Critical" ? "critical" : "warning",
        x: 20 + Math.random() * 60,
        y: 20 + Math.random() * 60,
      }]
    : [];

  const togglePlay = useCallback(() => setIsPlaying(p => !p), []);

  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement && containerRef.current) {
      await containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const captureFrame = useCallback(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#14532d";
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = "white";
    ctx.font = "bold 48px Arial";
    ctx.textAlign = "center";
    ctx.fillText(`AGRISM - ${droneData?.zone ?? ""}`, 640, 300);
    ctx.font = "24px Arial";
    ctx.fillText(`${droneData?.timestamp ? new Date(droneData.timestamp).toLocaleString() : ""}`, 640, 380);
    if (droneData?.detection) {
      ctx.fillStyle = "#ef4444";
      ctx.fillText(`Detection: ${droneData.detection.label} (${droneData.detection.confidence}%)`, 640, 440);
    }
    const link = document.createElement("a");
    link.download = `agrism-capture-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [droneData]);

  const printReport = useCallback(() => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const statusColor = droneData?.zone_status === "Critical" ? "red" : droneData?.zone_status === "Risk" ? "orange" : "green";
    printWindow.document.write(`
      <html><head><title>Rapport AGRISM</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
        h1 { color: #166534; border-bottom: 2px solid #166534; padding-bottom: 10px; }
        .section { margin: 20px 0; padding: 15px; background: #f9fafb; border-radius: 8px; }
        .label { color: #666; font-size: 12px; text-transform: uppercase; }
        .value { font-size: 18px; font-weight: bold; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        .badge { display: inline-block; padding: 4px 12px; border-radius: 12px; background: ${statusColor}; color: white; font-size: 12px; }
        footer { margin-top: 30px; font-size: 11px; color: #999; border-top: 1px solid #ddd; padding-top: 10px; }
      </style></head><body>
      <h1>Rapport de Surveillance Agricole</h1>
      <p>AGRISM - ${new Date().toLocaleDateString("fr-FR")}</p>
      <div class="section">
        <h2>Données du Drone</h2>
        <div class="grid">
          <div><div class="label">Zone</div><div class="value">${droneData?.zone ?? "—"}</div></div>
          <div><div class="label">Statut</div><div class="badge">${droneData?.zone_status ?? "—"}</div></div>
          <div><div class="label">Batterie</div><div class="value">${droneData?.battery_pct ?? "—"}%</div></div>
          <div><div class="label">Altitude</div><div class="value">${droneData?.altitude_m ?? "—"} m</div></div>
          <div><div class="label">Température</div><div class="value">${droneData?.temperature_c ?? "—"}°C</div></div>
          <div><div class="label">Humidité</div><div class="value">${droneData?.humidity_pct ?? "—"}%</div></div>
          <div><div class="label">Vent</div><div class="value">${droneData?.wind_kmh ?? "—"} km/h</div></div>
          <div><div class="label">NDVI</div><div class="value">${droneData?.ndvi?.toFixed(2) ?? "—"}</div></div>
        </div>
      </div>
      ${droneData?.detection ? `
      <div class="section">
        <h2>Détection</h2>
        <div class="grid">
          <div><div class="label">Type</div><div class="value">${droneData.detection.type}</div></div>
          <div><div class="label">Nom</div><div class="value">${droneData.detection.label}</div></div>
          <div><div class="label">Confiance</div><div class="value">${droneData.detection.confidence}%</div></div>
        </div>
      </div>` : ""}
      <footer>Généré par AGRISM — Système de Surveillance Agricole Intelligent</footer>
      </body></html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  }, [droneData]);

  const flightMinutes = Math.floor(history.length / 60);
  const flightSeconds = history.length % 60;
  const flightTimeStr = `${String(flightMinutes).padStart(2, "0")}:${String(flightSeconds).padStart(2, "0")}`;
  const areaScanned = (history.length * 0.004).toFixed(1);

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-[1800px] mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2 flex items-center gap-3">
            <Video className="w-8 h-8 text-primary" />
            {t("liveMonitoring.title")}
          </h1>
          <p className="text-muted-foreground">{t("liveMonitoring.subtitle")}</p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          <div className="xl:col-span-3 space-y-6">
            <div ref={containerRef} className="bg-card rounded-xl border border-border shadow-lg overflow-hidden">
              <div className="bg-gradient-to-r from-primary to-primary/80 p-4 flex items-center justify-between">
                <div className="flex items-center gap-4 text-white">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-white/20 backdrop-blur-sm rounded-lg">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-sm font-medium">{t("common.live")}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="w-4 h-4" />
                    <span>{droneData?.zone ?? "—"}</span>
                  </div>
                  <div className="text-sm text-white/80">
                    {droneData ? new Date(droneData.timestamp).toLocaleTimeString() : ""}
                  </div>
                </div>
                <button onClick={toggleFullscreen} className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white">
                  {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                </button>
              </div>

              <div className="aspect-video bg-black relative overflow-hidden">
                <video
                  className="absolute inset-0 w-full h-full object-cover"
                  src={VIDEO_URL}
                  autoPlay
                  muted
                  loop
                  playsInline
                />

                {showDetections && detections.map((detection) => (
                  <div
                    key={detection.id}
                    className="absolute transition-all duration-500"
                    style={{ left: `${detection.x}%`, top: `${detection.y}%`, transform: "translate(-50%, -50%)" }}
                  >
                    <div className={`w-32 h-32 lg:w-40 lg:h-40 border-2 rounded-lg ${detection.status === "critical" ? "border-red-500" : "border-yellow-500"}`}>
                      <div className={`absolute -top-8 left-0 px-2 py-1 text-xs rounded ${detection.status === "critical" ? "bg-red-600 text-white" : "bg-yellow-600 text-white"}`}>
                        {detection.name} • {detection.confidence}%
                      </div>
                    </div>
                  </div>
                ))}

                <div className="absolute top-4 left-4">
                  <div className="px-3 py-2 bg-black/60 backdrop-blur-sm text-white text-sm rounded-lg">
                    {t("dashboard.zoneLabel", { zone: droneData?.zone?.charAt(0) ?? "—" })}
                  </div>
                </div>
                <div className="absolute top-4 right-4">
                  <div className="px-3 py-2 bg-black/60 backdrop-blur-sm text-white text-sm rounded-lg">
                    {droneData?.zone_status ?? "—"}
                  </div>
                </div>
                <div className="absolute bottom-4 left-4">
                  <div className="flex items-center gap-2 px-3 py-2 bg-black/60 backdrop-blur-sm text-white text-sm rounded-lg">
                    <div className={`w-2 h-2 rounded-full ${droneData?.zone_status === "Critical" ? "bg-red-500" : droneData?.zone_status === "Risk" ? "bg-yellow-500" : "bg-green-500"}`} />
                    <span>NDVI: {droneData?.ndvi?.toFixed(2) ?? "—"}</span>
                  </div>
                </div>
                <div className="absolute bottom-4 right-4">
                  <div className="px-3 py-2 bg-black/60 backdrop-blur-sm text-white text-sm rounded-lg">
                    ALT: {droneData?.altitude_m?.toFixed(0) ?? "—"}m
                  </div>
                </div>
              </div>

              <div className="p-4 bg-muted/50 border-t border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button onClick={togglePlay} className="w-10 h-10 bg-primary text-primary-foreground rounded-lg flex items-center justify-center hover:bg-primary/90 transition-colors">
                      {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                    </button>
                    <button onClick={captureFrame} className="px-4 py-2 bg-card border border-border rounded-lg hover:bg-muted transition-colors flex items-center gap-2">
                      <Camera className="w-4 h-4" />
                      <span className="hidden sm:inline">{t("liveMonitoring.captureFrame")}</span>
                    </button>
                    <button onClick={printReport} className="px-4 py-2 bg-card border border-border rounded-lg hover:bg-muted transition-colors flex items-center gap-2">
                      <Printer className="w-4 h-4" />
                      <span className="hidden sm:inline">{t("fieldMap.generateReport")}</span>
                    </button>
                    <button className="px-4 py-2 bg-card border border-border rounded-lg hover:bg-muted transition-colors flex items-center gap-2">
                      <Download className="w-4 h-4" />
                      <span className="hidden sm:inline">{t("liveMonitoring.record")}</span>
                    </button>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={showDetections} onChange={(e) => setShowDetections(e.target.checked)} className="w-4 h-4 rounded text-primary" />
                    <span className="text-sm text-foreground hidden sm:inline">{t("liveMonitoring.showDetections")}</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4">{t("liveMonitoring.activeDetections")}</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {detections.map((detection) => (
                  <div key={detection.id} className={`p-4 rounded-lg border-2 ${detection.status === "critical" ? "bg-red-50 border-red-200" : "bg-yellow-50 border-yellow-200"}`}>
                    <div className="flex items-center gap-2 mb-2">
                      {detection.status === "success" ? (
                        <CheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <AlertTriangle className={`w-5 h-5 ${detection.status === "critical" ? "text-red-600" : "text-yellow-600"}`} />
                      )}
                      <h4 className="text-foreground font-medium text-sm">{detection.name}</h4>
                    </div>
                    <div className="space-y-1 text-sm">
                      <p className="text-muted-foreground">{t("common.zone")}: {detection.zone}</p>
                      <p className="text-muted-foreground">{t("common.status")}: {detection.type}</p>
                      <p className="text-primary font-medium">{t("common.confidence")}: {detection.confidence}%</p>
                    </div>
                  </div>
                ))}
                {detections.length === 0 && (
                  <p className="text-muted-foreground text-sm col-span-3 text-center py-8">{t("common.noData")}</p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
                <Radio className="w-5 h-5 text-success" />
                {t("liveMonitoring.title")}
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("liveMonitoring.connection")}</span>
                  <span className="text-sm font-medium text-green-600">{t("common.active")}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("liveMonitoring.battery")}</span>
                  <span className="text-sm font-medium text-foreground">{droneData?.battery_pct ?? "—"}%</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("dashboard.altitude")}</span>
                  <span className="text-sm font-medium text-foreground">{droneData?.altitude_m ? `${droneData.altitude_m} m` : "—"}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("liveMonitoring.speed")}</span>
                  <span className="text-sm font-medium text-foreground">{droneData?.speed_kmh ? `${droneData.speed_kmh} km/h` : "—"}</span>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4">{t("liveMonitoring.ndviHealthIndex")}</h3>
              <div className="flex justify-center">
                <div className="w-40 h-40 rounded-full flex items-center justify-center" style={{
                  background: `conic-gradient(${(droneData?.ndvi ?? 0) < 0.4 ? "#ef4444" : (droneData?.ndvi ?? 0) < 0.7 ? "#f59e0b" : "#22c55e"} ${(droneData?.ndvi ?? 0) * 100}%, #e5e7eb 0%)`,
                }}>
                  <div className="w-28 h-28 bg-card rounded-full flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold text-foreground">{droneData?.ndvi?.toFixed(2) ?? "—"}</span>
                    <span className="text-xs text-muted-foreground">NDVI</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 text-center">
                <span className={`font-semibold ${(droneData?.ndvi ?? 0) < 0.4 ? "text-red-500" : (droneData?.ndvi ?? 0) < 0.7 ? "text-yellow-500" : "text-green-500"}`}>
                  {(droneData?.ndvi ?? 0) < 0.4 ? t("liveMonitoring.poorVegetation") : (droneData?.ndvi ?? 0) < 0.7 ? t("liveMonitoring.moderateVegetation") : t("liveMonitoring.healthyVegetation")}
                </span>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4">{t("liveMonitoring.environmentalData")}</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <Thermometer className="w-5 h-5 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">{t("liveMonitoring.temperature")}</p>
                    <p className="font-medium text-foreground">{droneData?.temperature_c ? `${droneData.temperature_c}°C` : "—"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <Wind className="w-5 h-5 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">{t("liveMonitoring.humidity")}</p>
                    <p className="font-medium text-foreground">{droneData?.humidity_pct ? `${droneData.humidity_pct}%` : "—"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <Wind className="w-5 h-5 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">{t("liveMonitoring.windSpeed")}</p>
                    <p className="font-medium text-foreground">{droneData?.wind_kmh ? `${droneData.wind_kmh} km/h` : "—"}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4">{t("liveMonitoring.sessionStats")}</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{t("dashboard.flightTime")}</span>
                  <span className="text-sm font-medium text-foreground">{flightTimeStr}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{t("liveMonitoring.areaScanned")}</span>
                  <span className="text-sm font-medium text-foreground">{areaScanned} ha</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{t("liveMonitoring.detections")}</span>
                  <span className="text-sm font-medium text-foreground">{detections.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{t("liveMonitoring.framesCaptured")}</span>
                  <span className="text-sm font-medium text-foreground">{history.length}</span>
                </div>
              </div>
            </div>

            {history.length > 2 && (
              <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
                <h3 className="text-foreground font-semibold mb-4 text-sm flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  NDVI {t("liveMonitoring.trend")}
                </h3>
                <ResponsiveContainer width="100%" height={120}>
                  <LineChart data={history.slice(-30)}>
                    <XAxis dataKey="timestamp" hide />
                    <YAxis domain={[0, 1]} hide />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                      formatter={(value: number) => [value.toFixed(2), "NDVI"]}
                      labelFormatter={() => ""}
                    />
                    <Line type="monotone" dataKey="ndvi" stroke="#22c55e" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
                <div className="flex justify-between text-xs text-muted-foreground mt-2">
                  <span>{t("liveMonitoring.now")}</span>
                  <span>{history.length > 30 ? `-30 ${t("liveMonitoring.frames")}` : `${history.length} ${t("liveMonitoring.frames")}`}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
