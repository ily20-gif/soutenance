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
  Scan,
  Loader2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { io, Socket } from "socket.io-client";

const SOCKET_URL = "http://localhost:5102";

type DroneData = {
  timestamp: string;
  drone_id: string;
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

type YoloDetection = {
  id: number;
  class_name: string;
  agriculture_label: string;
  confidence: number;
  bbox_percent: {
    x1: number; y1: number;
    x2: number; y2: number;
    width_pct: number; height_pct: number;
    center_x: number; center_y: number;
  };
  disease_classification?: {
    label: string;
    confidence: number;
  };
};

const CLASS_COLORS: Record<string, { border: string; bg: string; text: string; label: string }> = {
  malade:        { border: "#dc2626", bg: "#fef2f2", text: "text-red-600", label: "Malade" },
  sain:          { border: "#16a34a", bg: "#f0fdf4", text: "text-green-600", label: "Sain" },
  sol_nu:        { border: "#92400e", bg: "#fefce8", text: "text-amber-700", label: "Sol Nu" },
  mauvaise_herbe:{ border: "#ea580c", bg: "#fff7ed", text: "text-orange-600", label: "Mauvaise Herbe" },
};

const CLASS_DEFAULT = { border: "#ef4444", bg: "#fef2f2", text: "text-red-600", label: "Objet" };

function getClassStyle(className: string) {
  return CLASS_COLORS[className.toLowerCase()] || CLASS_DEFAULT;
}

const VIDEO_URL = "https://assets.mixkit.co/videos/35853/35853-720.mp4";
const YOLO_INTERVAL = 2000;

export function LiveMonitoring() {
  const { t } = useTranslation();
  const [isPlaying, setIsPlaying] = useState(true);
  const [showDetections, setShowDetections] = useState(true);
  const [droneData, setDroneData] = useState<DroneData | null>(null);
  const [history, setHistory] = useState<DroneData[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [yoloDetections, setYoloDetections] = useState<YoloDetection[]>([]);
  const [yoloNdvi, setYoloNdvi] = useState<number | null>(null);
  const [yoloStatus, setYoloStatus] = useState<string>("idle");
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const yoloRef = useRef<AbortController | null>(null);
  const socketRef = useRef<Socket | null>(null);

  // WebSocket for drone telemetry
  useEffect(() => {
    socketRef.current = io(SOCKET_URL, { transports: ["websocket", "polling"] });

    socketRef.current.on("connect", () => setError(null));
    socketRef.current.on("trame_drone", (data: any) => {
      setDroneData(data);
      setHistory((prev) => [...prev.slice(-180), data]);
    });
    socketRef.current.on("disconnect", () => setError(t("liveMonitoring.connectionLost")));
    socketRef.current.on("connect_error", () => setError(t("liveMonitoring.droneServiceUnavailable")));

    return () => { socketRef.current?.disconnect(); };
  }, []);

  // YOLO detection from video frames
  useEffect(() => {
    if (!isPlaying || !videoRef.current) return;
    yoloRef.current = new AbortController();

    const captureAndDetect = async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, 640, 360);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.6)
      );
      if (!blob) return;

      try {
        setYoloStatus("analyzing");
        const formData = new FormData();
        formData.append("image", blob, `frame-${Date.now()}.jpg`);

        const response = await fetch("http://localhost:3000/api/detect-yolo", {
          method: "POST",
          body: formData,
          signal: yoloRef.current?.signal,
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        if (data.success) {
          const mapped = (data.detections || []).map((d: any, i: number) => ({
            id: Date.now() + i,
            class_name: d.class_name,
            agriculture_label: d.agriculture_label,
            confidence: d.confidence,
            bbox_percent: d.bbox_percent,
            disease_classification: d.disease_classification,
          }));
          setYoloDetections(mapped);
          if (data.ndvi != null) setYoloNdvi(data.ndvi);
          setYoloStatus("active");
        }
      } catch (err: any) {
        if (err.name !== "AbortError") {
          setYoloStatus("error");
          setError("YOLO service unavailable");
        }
      }
    };

    captureAndDetect();
    const interval = setInterval(captureAndDetect, YOLO_INTERVAL);
    return () => {
      clearInterval(interval);
      yoloRef.current?.abort();
    };
  }, [isPlaying]);

  const effectiveNdvi = yoloNdvi ?? droneData?.ndvi ?? null;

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

  const captureSnapshot = useCallback(() => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, 1280, 720);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, 1280, 80);
    ctx.fillStyle = "white";
    ctx.font = "bold 36px Arial";
    ctx.textAlign = "left";
    ctx.fillText(`AGRISM - ${droneData?.zone ?? ""}  |  NDVI: ${effectiveNdvi?.toFixed(2) ?? "—"}`, 20, 50);

    for (const det of yoloDetections) {
      const x = (det.bbox_percent.x1 / 100) * 1280;
      const y = (det.bbox_percent.y1 / 100) * 720;
      const w = (det.bbox_percent.width_pct / 100) * 1280;
      const h = (det.bbox_percent.height_pct / 100) * 720;
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 18px Arial";
      ctx.fillText(`${det.agriculture_label} ${det.confidence}%`, x, y - 5);
    }

    const link = document.createElement("a");
    link.download = `agrism-capture-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [droneData, yoloDetections, effectiveNdvi]);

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
      ${effectiveNdvi != null ? `<p><strong>NDVI (YOLO):</strong> ${effectiveNdvi.toFixed(3)}</p>` : ""}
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
          <div><div class="label">NDVI</div><div class="value">${effectiveNdvi?.toFixed(3) ?? "—"}</div></div>
        </div>
      </div>
      ${yoloDetections.length > 0 ? `
      <div class="section">
        <h2>Détections YOLO (${yoloDetections.length})</h2>
        ${yoloDetections.map(d => `
          <div style="margin: 8px 0; padding: 8px; background: #fef2f2; border-radius: 4px;">
            <strong>${d.agriculture_label}</strong> — ${d.confidence}% conf
            ${d.disease_classification ? `<br/>Maladie: ${d.disease_classification.label} (${d.disease_classification.confidence}%)` : ""}
          </div>
        `).join("")}
      </div>` : ""}
      <footer>Généré par AGRISM — Système de Surveillance Agricole Intelligent</footer>
      </body></html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  }, [droneData, yoloDetections, effectiveNdvi]);

  const flightMinutes = Math.floor(history.length / 30);
  const flightSeconds = (history.length % 30) * 2;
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
                    <div className={`w-2 h-2 ${yoloStatus === "active" ? "bg-green-500" : "bg-red-500"} rounded-full animate-pulse`} />
                    <span className="text-sm font-medium">{t("common.live")}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="w-4 h-4" />
                    <span>{droneData?.zone ?? "—"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Eye className="w-4 h-4" />
                    <span className={yoloStatus === "active" ? "text-green-300" : yoloStatus === "error" ? "text-red-300" : "text-white/60"}>
                      YOLO: {yoloStatus === "active" ? "ON" : yoloStatus === "analyzing" ? "..." : "OFF"}
                    </span>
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
                  ref={videoRef}
                  className="absolute inset-0 w-full h-full object-cover"
                  src={VIDEO_URL}
                  autoPlay
                  muted
                  loop
                  playsInline
                />

                {showDetections && yoloDetections.map((det) => {
                  const { x1, y1, width_pct, height_pct } = det.bbox_percent;
                  const style = getClassStyle(det.agriculture_label);
                  return (
                    <div
                      key={det.id}
                      className="absolute border-2 rounded-lg transition-all duration-300"
                      style={{
                        left: `${x1}%`,
                        top: `${y1}%`,
                        width: `${width_pct}%`,
                        height: `${height_pct}%`,
                        borderColor: style.border,
                      }}
                    >
                      <div
                        className="absolute -top-7 left-0 px-2 py-0.5 text-white text-[10px] rounded-t whitespace-nowrap"
                        style={{ backgroundColor: style.border }}
                      >
                        {style.label} • {det.confidence}%
                      </div>
                    </div>
                  );
                })}

                <div className="absolute top-4 left-4">
                  <div className="px-3 py-2 bg-black/60 backdrop-blur-sm text-white text-sm rounded-lg">
                    {droneData?.drone_id ?? "DRONE-01"}
                  </div>
                </div>
                <div className="absolute top-4 right-4">
                  <div className={`px-3 py-2 backdrop-blur-sm text-white text-sm rounded-lg ${
                    droneData?.zone_status === "Critical" ? "bg-red-600/80" :
                    droneData?.zone_status === "Risk" ? "bg-yellow-600/80" :
                    "bg-green-600/80"
                  }`}>
                    {droneData?.zone_status ?? "—"}
                  </div>
                </div>
                <div className="absolute bottom-4 left-4">
                  <div className="flex items-center gap-2 px-3 py-2 bg-black/60 backdrop-blur-sm text-white text-sm rounded-lg">
                    <div className={`w-2 h-2 rounded-full ${(effectiveNdvi ?? 0) < 0.4 ? "bg-red-500" : (effectiveNdvi ?? 0) < 0.7 ? "bg-yellow-500" : "bg-green-500"}`} />
                    <span>NDVI: {effectiveNdvi?.toFixed(3) ?? "—"}</span>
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
                    <button onClick={captureSnapshot} className="px-4 py-2 bg-card border border-border rounded-lg hover:bg-muted transition-colors flex items-center gap-2">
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
              <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
                <Scan className="w-5 h-5 text-primary" />
                {t("liveMonitoring.yoloDetections")}
                {yoloStatus === "active" && (
                  <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">{t("common.active")}</span>
                )}
                {yoloStatus === "error" && (
                  <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full">{t("common.unavailable")}</span>
                )}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {yoloDetections.map((det) => {
                  const style = getClassStyle(det.agriculture_label);
                  const Icon = det.agriculture_label === "sain" ? CheckCircle : AlertTriangle;
                  return (
                    <div key={det.id} className="p-4 rounded-lg border-2" style={{ borderColor: style.border, backgroundColor: style.bg }}>
                      <div className="flex items-center gap-2 mb-2">
                        <Icon className={`w-5 h-5 flex-shrink-0 ${style.text}`} />
                        <div>
                          <h4 className="text-foreground font-medium text-sm">{style.label}</h4>
                          <p className="text-xs text-muted-foreground">{det.class_name}</p>
                        </div>
                      </div>
                      <div className="space-y-1 text-sm">
                        <p className={`font-medium ${style.text}`}>{t("common.confidence")}: {det.confidence}%</p>
                        <p className="text-muted-foreground">
                          {t("liveMonitoring.position")} ({det.bbox_percent.x1.toFixed(0)}%, {det.bbox_percent.y1.toFixed(0)}%)
                        </p>
                        {det.disease_classification && (
                          <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${style.border}40` }}>
                            <p className="text-xs text-muted-foreground">{t("liveMonitoring.cnnClassification")}:</p>
                            <p className="font-medium text-foreground text-sm">
                              {det.disease_classification.label}
                              <span className={style.text}>&nbsp;({det.disease_classification.confidence}%)</span>
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {yoloDetections.length === 0 && (
                  <p className="text-muted-foreground text-sm col-span-2 text-center py-8">
                    {yoloStatus === "analyzing" ? t("liveMonitoring.analyzing") : t("liveMonitoring.noYoloDetections")}
                  </p>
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
                  <span className="text-sm font-medium text-foreground">{droneData?.wind_kmh ? `${droneData.wind_kmh} km/h` : "—"}</span>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4">{t("liveMonitoring.ndviHealthIndex")}</h3>
              <div className="flex justify-center">
                <div className="w-40 h-40 rounded-full flex items-center justify-center" style={{
                  background: `conic-gradient(${(effectiveNdvi ?? 0) < 0.4 ? "#ef4444" : (effectiveNdvi ?? 0) < 0.7 ? "#f59e0b" : "#22c55e"} ${(effectiveNdvi ?? 0) * 100}%, #e5e7eb 0%)`,
                }}>
                  <div className="w-28 h-28 bg-card rounded-full flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold text-foreground">{effectiveNdvi?.toFixed(3) ?? "—"}</span>
                    <span className="text-xs text-muted-foreground">NDVI</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 text-center">
                <span className={`font-semibold ${(effectiveNdvi ?? 0) < 0.4 ? "text-red-500" : (effectiveNdvi ?? 0) < 0.7 ? "text-yellow-500" : "text-green-500"}`}>
                  {(effectiveNdvi ?? 0) < 0.4 ? t("liveMonitoring.poorVegetation") : (effectiveNdvi ?? 0) < 0.7 ? t("liveMonitoring.moderateVegetation") : t("liveMonitoring.healthyVegetation")}
                </span>
                <p className="text-xs text-muted-foreground mt-1">{t("liveMonitoring.estimatedViaYolo")}</p>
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
                  <span className="text-sm font-medium text-foreground">{yoloDetections.length}</span>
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
