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
  AlertCircle,
  CheckCircle,
  Printer,
  TrendingUp,
  Scan,
  Loader2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { io, Socket } from "socket.io-client";
import { addAlert } from "../../shared/alertStore";
import { addLocalDetection } from "../../shared/dashboardStore";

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
  image_url?: string;
  detection: {
    label: string;
    type: string;
    confidence: number;
    class_name?: string;
    agriculture_label?: string;
    bbox_percent?: {
      x1: number; y1: number;
      width_pct: number; height_pct: number;
    };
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
  const [yoloSimulated, setYoloSimulated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedSource, setFeedSource] = useState<"video" | "drone">("video");
  const [videoError, setVideoError] = useState(false);
  const [selectedDrone, setSelectedDrone] = useState("DRONE-01");
  const DRONES = ["DRONE-01", "DRONE-02", "DRONE-03"];
  const [liveTelemetry, setLiveTelemetry] = useState<{
    battery: number; altitude: number; temperature: number; humidity: number;
    wind: number; speed: number; ndvi: number; zone: string; zoneStatus: "Healthy" | "Critical" | "Risk";
  }>({
    battery: 85, altitude: 45, temperature: 27, humidity: 62, wind: 10, speed: 14, ndvi: 0.65, zone: "A-1", zoneStatus: "Healthy",
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const yoloRef = useRef<AbortController | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const zoneRef = useRef("A-1");

  // WebSocket for drone telemetry
  useEffect(() => {
    socketRef.current = io(SOCKET_URL, { transports: ["websocket", "polling"] });

    socketRef.current.on("connect", () => setError(null));
    socketRef.current.on("trame_drone", (data: any) => {
      setDroneData(data);
      setHistory((prev) => [...prev.slice(-180), data]);
      if (data.detection && (data.detection.type === "Disease" || data.detection.type === "Pest")) {
        addAlert({
          type: data.detection.type === "Disease" ? "disease" : "pest",
          severity: data.detection.confidence >= 85 ? "critical" : data.detection.confidence >= 70 ? "high" : "medium",
          title: `${data.detection.label} détecté en ${data.zone}`,
          description: `Détection par drone: ${data.detection.label} (${data.detection.type}) avec ${data.detection.confidence}% de confiance.`,
        });
        addLocalDetection({
          disease: data.detection.label,
          fieldId: data.zone || "field-a",
          confidence: data.detection.confidence,
          createdAt: data.timestamp || new Date().toISOString(),
          severity: data.detection.confidence >= 85 ? "high" : "medium",
        });
      }
    });
    socketRef.current.on("disconnect", () => setError(t("liveMonitoring.connectionLost")));
    socketRef.current.on("connect_error", () => setError(t("liveMonitoring.droneServiceUnavailable")));

    return () => { socketRef.current?.disconnect(); };
  }, []);

  // HTTP fallback for drone telemetry when WebSocket fails
  useEffect(() => {
    if (feedSource !== "drone") return;
    const fallbackInterval = setInterval(async () => {
      if (socketRef.current?.connected) return;
      try {
        const res = await fetch("http://localhost:3000/api/trame");
        if (!res.ok) return;
        const data = await res.json();
        setDroneData(data);
        setHistory((prev) => [...prev.slice(-180), data]);
      } catch {
        // silently ignore, will retry
      }
    }, 2000);
    return () => clearInterval(fallbackInterval);
  }, [feedSource]);

  // Simulated telemetry for sidebar data (battery, altitude, temp, etc.)
  useEffect(() => {
    const zones = ["A-1", "A-2", "A-3", "B-1", "B-2", "B-3", "C-1", "C-2"];
    let tick = 0;
    const simInterval = setInterval(() => {
      tick++;
      setLiveTelemetry((prev) => ({
        battery: Math.max(5, +(prev.battery - 0.08).toFixed(1)),
        altitude: +(42 + Math.sin(tick / 12) * 4 + (Math.random() - 0.5) * 1.5).toFixed(1),
        temperature: +(26 + Math.sin(tick / 8) * 3 + (Math.random() - 0.5) * 1.2).toFixed(1),
        humidity: +(60 + Math.cos(tick / 10) * 12 + (Math.random() - 0.5) * 3).toFixed(1),
        wind: +(8 + Math.sin(tick / 6) * 4 + (Math.random() - 0.5) * 2).toFixed(1),
        speed: +(12 + Math.sin(tick / 5) * 3 + (Math.random() - 0.5) * 1.5).toFixed(1),
        ndvi: +(0.45 + Math.sin(tick / 15) * 0.25 + (Math.random() - 0.5) * 0.08).toFixed(3),
        zone: zones[Math.floor(Math.random() * zones.length)],
        zoneStatus: (prev.ndvi < 0.4 ? "Critical" : prev.humidity > 75 && prev.temperature > 28 ? "Risk" : "Healthy") as "Healthy" | "Critical" | "Risk",
      }));
    }, 2000);
    return () => clearInterval(simInterval);
  }, []);

  useEffect(() => { zoneRef.current = liveTelemetry.zone; }, [liveTelemetry.zone]);

  // YOLO detection from video frames with simulation fallback
  useEffect(() => {
    if (feedSource !== "video") return;
    if (!isPlaying || !videoRef.current) return;
    yoloRef.current = new AbortController();
    let simAttempts = 0;
    let simFallbackActive = false;

    const CLASSES = ["sain", "malade", "sol_nu", "mauvaise_herbe"];
    const LABELS: Record<string, string> = { sain: "Sain", malade: "Malade", sol_nu: "Sol Nu", mauvaise_herbe: "Mauvaise Herbe" };
    const COLORS: Record<string, string> = { sain: "#16a34a", malade: "#dc2626", sol_nu: "#92400e", mauvaise_herbe: "#ea580c" };

    function generateSimDetections(): YoloDetection[] {
      const count = Math.floor(Math.random() * 3) + 1;
      return Array.from({ length: count }, (_, i) => {
        const cls = CLASSES[Math.floor(Math.random() * CLASSES.length)];
        const cx = 5 + Math.random() * 70;
        const cy = 5 + Math.random() * 70;
        const w = 8 + Math.random() * 25;
        const h = 8 + Math.random() * 25;
        return {
          id: Date.now() + i,
          class_name: cls,
          agriculture_label: cls,
          confidence: Math.floor(65 + Math.random() * 33),
          bbox_percent: {
            x1: cx, y1: cy,
            x2: cx + w, y2: cy + h,
            width_pct: w, height_pct: h,
            center_x: cx + w / 2, center_y: cy + h / 2,
          },
          disease_classification: cls === "malade" ? {
            label: ["Mildiou", "Oïdium", "Rouille", "Alternaria"][Math.floor(Math.random() * 4)],
            confidence: Math.floor(60 + Math.random() * 38),
          } : undefined,
        };
      });
    }

    function startSimulation() {
      if (simFallbackActive) return;
      simFallbackActive = true;
      setYoloSimulated(true);
      setError(null);
      setYoloStatus("active");
      if (typeof ndviInterval === "undefined") {
        ndviInterval = setInterval(() => {
          setYoloNdvi(+(0.3 + Math.random() * 0.65).toFixed(3));
        }, 3000);
      }
      const simInterval = setInterval(() => {
        const detections = generateSimDetections();
        setYoloDetections(detections);
        detections.forEach((d) => {
          if (d.class_name === "malade" || d.class_name === "mauvaise_herbe") {
            const diseaseName = d.disease_classification?.label || d.agriculture_label;
            addAlert({
              type: d.class_name === "malade" ? "disease" : "pest",
              severity: d.confidence >= 85 ? "critical" : d.confidence >= 70 ? "high" : "medium",
              title: `${diseaseName} détecté en ${zoneRef.current}`,
              description: `Détection automatique: ${d.agriculture_label} avec ${d.confidence}% de confiance. Zone: ${zoneRef.current}`,
            });
            addLocalDetection({
              disease: diseaseName,
              fieldId: zoneRef.current,
              confidence: d.confidence,
              createdAt: new Date().toISOString(),
              severity: d.confidence >= 85 ? "high" : d.confidence >= 70 ? "medium" : "low",
            });
          }
        });
      }, YOLO_INTERVAL);
      simIntervals.push(simInterval);
    }

    const simIntervals: number[] = [];
    let ndviInterval: number | undefined;

    const captureAndDetect = async () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;

      let blob: Blob | null = null;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, 640, 360);
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.6)
        );
      } catch {
        startSimulation();
        return;
      }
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
          mapped.forEach((d: YoloDetection) => {
            if (d.class_name === "malade" || d.class_name === "mauvaise_herbe") {
              const diseaseName = d.disease_classification?.label || d.agriculture_label;
              addAlert({
                type: d.class_name === "malade" ? "disease" : "pest",
                severity: d.confidence >= 85 ? "critical" : d.confidence >= 70 ? "high" : "medium",
                title: `${diseaseName} détecté en ${zoneRef.current}`,
                description: `Détection YOLO: ${d.agriculture_label} avec ${d.confidence}% de confiance. Zone: ${zoneRef.current}`,
              });
              addLocalDetection({
                disease: diseaseName,
                fieldId: zoneRef.current,
                confidence: d.confidence,
                createdAt: new Date().toISOString(),
                severity: d.confidence >= 85 ? "high" : d.confidence >= 70 ? "medium" : "low",
              });
            }
          });
        }
      } catch {
        simAttempts++;
        if (simAttempts >= 2 && !simFallbackActive) {
          startSimulation();
        }
      }
    };

    captureAndDetect();
    const interval = setInterval(captureAndDetect, YOLO_INTERVAL);
    return () => {
      clearInterval(interval);
      yoloRef.current?.abort();
      simIntervals.forEach(clearInterval);
      if (ndviInterval) clearInterval(ndviInterval);
      setYoloSimulated(false);
    };
  }, [isPlaying, feedSource]);

  const effectiveNdvi = feedSource === "drone" ? (droneData?.ndvi ?? liveTelemetry.ndvi) : (yoloNdvi ?? liveTelemetry.ndvi);

  const activeDetectionsList = feedSource === "drone"
    ? (droneData?.detection ? [{
        id: 0,
        class_name: droneData.detection.class_name || droneData.detection.label,
        agriculture_label: droneData.detection.agriculture_label || droneData.detection.label,
        confidence: droneData.detection.confidence,
        bbox_percent: droneData.detection.bbox_percent || { x1: 0, y1: 0, x2: 0, y2: 0, width_pct: 0, height_pct: 0, center_x: 0, center_y: 0 },
        disease_classification: undefined,
      }] : [])
    : yoloDetections;

  const togglePlay = useCallback(() => setIsPlaying(p => !p), []);

  const handleFeedSourceChange = useCallback((val: "video" | "drone") => {
    setFeedSource(val);
    setVideoError(false);
  }, []);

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
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    try {
      if (feedSource === "video") {
        const sourceEl = videoRef.current;
        if (!sourceEl) return;
        ctx.drawImage(sourceEl, 0, 0, 1280, 720);
      } else {
        ctx.fillStyle = "#0a0a0a";
        ctx.fillRect(0, 0, 1280, 720);
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.lineWidth = 1;
        for (let x = 0; x < 1280; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 720); ctx.stroke(); }
        for (let y = 0; y < 720; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1280, y); ctx.stroke(); }
        ctx.fillStyle = "rgba(255,255,255,0.15)";
        ctx.font = "bold 48px Arial";
        ctx.textAlign = "center";
        ctx.fillText(droneData?.zone || "A-1", 640, 380);
        if (droneData?.detection) {
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 3;
          ctx.strokeRect(480, 200, 320, 240);
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(480, 200, 320, 30);
          ctx.fillStyle = "white";
          ctx.font = "bold 16px Arial";
          ctx.textAlign = "left";
          ctx.fillText(`${droneData.detection.label} • ${droneData.detection.confidence}%`, 490, 222);
        }
      }
    } catch {
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, 1280, 720);
      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 24px Arial";
      ctx.textAlign = "center";
      ctx.fillText("Capture non disponible (source externe)", 640, 360);
      const link = document.createElement("a");
      link.download = `agrism-capture-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      return;
    }

    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, 1280, 80);
    ctx.fillStyle = "white";
    ctx.font = "bold 36px Arial";
    ctx.textAlign = "left";
    ctx.fillText(`AGRISM - ${droneData?.zone ?? ""}  |  NDVI: ${effectiveNdvi?.toFixed(2) ?? "—"}`, 20, 50);

    const listToDraw = feedSource === "video" ? yoloDetections : [];
    for (const det of listToDraw) {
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
  }, [droneData, yoloDetections, effectiveNdvi, feedSource]);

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
      ${activeDetectionsList.length > 0 ? `
      <div class="section">
        <h2>Détections YOLO (${activeDetectionsList.length})</h2>
        ${activeDetectionsList.map(d => {
          const style = getClassStyle(d.agriculture_label);
          return `
            <div style="margin: 8px 0; padding: 8px; background: #fef2f2; border-radius: 4px;">
              <strong>${style.label}</strong> — ${d.confidence}% conf
              ${d.disease_classification ? `<br/>Maladie: ${d.disease_classification.label} (${d.disease_classification.confidence}%)` : ""}
            </div>
          `;
        }).join("")}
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

  const display = droneData ? {
    droneId: droneData.drone_id,
    zone: droneData.zone,
    zoneStatus: droneData.zone_status,
    battery: droneData.battery_pct,
    altitude: droneData.altitude_m,
    temperature: droneData.temperature_c,
    humidity: droneData.humidity_pct,
    wind: droneData.wind_kmh,
    speed: droneData.speed_kmh,
    ndvi: effectiveNdvi ?? droneData.ndvi,
    timestamp: droneData.timestamp,
  } : {
    droneId: selectedDrone,
    zone: liveTelemetry.zone,
    zoneStatus: liveTelemetry.zoneStatus,
    battery: liveTelemetry.battery,
    altitude: liveTelemetry.altitude,
    temperature: liveTelemetry.temperature,
    humidity: liveTelemetry.humidity,
    wind: liveTelemetry.wind,
    speed: liveTelemetry.speed,
    ndvi: effectiveNdvi ?? liveTelemetry.ndvi,
    timestamp: new Date().toISOString(),
  };

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-[1800px] mx-auto">
        {error && (
          <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-700">{error}</p>
            <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600 text-xs">
              {t("common.dismiss") || "×"}
            </button>
          </div>
        )}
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
                    <span>{display.zone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Eye className="w-4 h-4" />
                    <span className={(feedSource === "drone" ? droneData : yoloStatus === "active") ? "text-green-300" : "text-white/60"}>
                      YOLO: {feedSource === "drone" ? (droneData ? "ON" : "SIM") : (yoloStatus === "active" ? "ON" : yoloStatus === "analyzing" ? "..." : (yoloSimulated ? "SIM" : "OFF"))}
                    </span>
                    {yoloSimulated && (
                      <span className="text-[10px] text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded-full">SIM</span>
                    )}
                  </div>
                  <div className="text-sm text-white/80">
                    {new Date(display.timestamp).toLocaleTimeString()}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 bg-white/10 px-2 py-1 rounded-lg">
                    <span className="text-xs text-white/80">{t("liveMonitoring.feedSource")}:</span>
                    <select
                      value={feedSource}
                      onChange={(e) => handleFeedSourceChange(e.target.value as "video" | "drone")}
                      className="bg-transparent text-white text-xs font-semibold focus:outline-none border-none cursor-pointer [color-scheme:dark]"
                    >
                      <option value="drone">{t("liveMonitoring.droneCamera")}</option>
                      <option value="video">{t("liveMonitoring.demoVideo")}</option>
                    </select>
                  </div>
                  {feedSource === "drone" && (
                    <div className="flex items-center gap-2 bg-white/10 px-2 py-1 rounded-lg">
                      <Radio className="w-3.5 h-3.5 text-white/80" />
                      <select
                        value={selectedDrone}
                        onChange={(e) => setSelectedDrone(e.target.value)}
                        className="bg-transparent text-white text-xs font-semibold focus:outline-none border-none cursor-pointer [color-scheme:dark]"
                      >
                        {DRONES.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                  )}
                  <button onClick={toggleFullscreen} className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white">
                    {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="aspect-video bg-black relative overflow-hidden">
                {feedSource === "drone" ? (
                  droneData ? (
                    <div className="absolute inset-0">
                      {/* Carte simulée du champ */}
                      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1280 720">
                        <defs>
                          <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">
                            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1"/>
                          </pattern>
                          <radialGradient id="ndvi-glow" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor={droneData.ndvi > 0.6 ? "rgba(34,197,94,0.3)" : droneData.ndvi > 0.3 ? "rgba(234,179,8,0.3)" : "rgba(239,68,68,0.3)"}/>
                            <stop offset="100%" stopColor="rgba(0,0,0,0)"/>
                          </radialGradient>
                        </defs>
                        <rect width="1280" height="720" fill="#0a0a0a"/>
                        <rect width="1280" height="720" fill="url(#grid)"/>
                        {/* Zone highlight */}
                        <rect x="440" y="160" width="400" height="400" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="2" rx="8"/>
                        <text x="640" y="370" textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="48" fontWeight="bold">{droneData.zone || "A-1"}</text>
                        {/* NDVI heatmap circle */}
                        <circle cx="640" cy="360" r="200" fill="url(#ndvi-glow)"/>
                        {/* Detection marker */}
                        {droneData.detection && (
                          <g>
                            <rect x="480" y="200" width="320" height="240" fill="none" stroke="#ef4444" strokeWidth="3" rx="4"/>
                            <rect x="480" y="200" width="320" height="32" fill="#ef4444" rx="4"/>
                            <text x="490" y="222" fill="white" fontSize="16" fontWeight="bold">
                              {droneData.detection.label} • {droneData.detection.confidence}%
                            </text>
                            <text x="490" y="425" fill="#ef4444" fontSize="14">
                              {droneData.detection.type === "Disease" ? "⚠ Maladie détectée" : "⚠ Parasite détecté"}
                            </text>
                          </g>
                        )}
                        {/* Drone position indicator */}
                        <g transform="translate(640,360)">
                          <circle r="6" fill="#22c55e" opacity="0.8"/>
                          <circle r="12" fill="none" stroke="#22c55e" strokeWidth="2" opacity="0.4">
                            <animate attributeName="r" from="8" to="20" dur="1.5s" repeatCount="indefinite"/>
                            <animate attributeName="opacity" from="0.6" to="0" dur="1.5s" repeatCount="indefinite"/>
                          </circle>
                        </g>
                      </svg>
                      {/* Télémétrie superposée */}
                      <div className="absolute top-4 left-4 flex items-center gap-4">
                        <div className="px-3 py-2 bg-black/70 backdrop-blur-sm text-white text-sm rounded-lg border border-white/10">
                          {droneData.drone_id || "DRONE-01"}
                        </div>
                        <div className="px-3 py-2 bg-black/70 backdrop-blur-sm rounded-lg border border-white/10 flex items-center gap-2">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"/>
                          <span className="text-white text-xs font-medium">VOL EN DIRECT</span>
                        </div>
                      </div>
                      <div className="absolute top-4 right-4">
                        <div className={`px-4 py-2 backdrop-blur-sm text-white text-sm font-semibold rounded-lg border border-white/10 ${
                          droneData.zone_status === "Critical" ? "bg-red-600/80" :
                          droneData.zone_status === "Risk" ? "bg-yellow-600/80" :
                          "bg-green-600/80"
                        }`}>
                          {droneData.zone_status === "Critical" ? "CRITIQUE" : droneData.zone_status === "Risk" ? "RISQUE" : "SAIN"}
                        </div>
                      </div>
                      <div className="absolute bottom-4 left-4 flex items-center gap-3">
                        <div className="px-3 py-2 bg-black/70 backdrop-blur-sm text-white text-sm rounded-lg border border-white/10 flex items-center gap-2">
                          <div className={`w-2.5 h-2.5 rounded-full ${droneData.ndvi < 0.4 ? "bg-red-500" : droneData.ndvi < 0.7 ? "bg-yellow-500" : "bg-green-500"}`}/>
                          <span>NDVI: {droneData.ndvi.toFixed(3)}</span>
                        </div>
                        <div className="px-3 py-2 bg-black/70 backdrop-blur-sm text-white text-sm rounded-lg border border-white/10">
                          ALT: {droneData.altitude_m?.toFixed(0) || "—"}m
                        </div>
                        <div className="px-3 py-2 bg-black/70 backdrop-blur-sm text-white text-sm rounded-lg border border-white/10">
                          {droneData.temperature_c?.toFixed(1) || "—"}°C
                        </div>
                      </div>
                      <div className="absolute bottom-4 right-4">
                        <div className="px-3 py-2 bg-black/70 backdrop-blur-sm text-white text-xs rounded-lg border border-white/10">
                          {new Date(droneData.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-3">
                      <Loader2 className="w-10 h-10 animate-spin text-primary" />
                      <p className="text-sm">{t("liveMonitoring.loadingDroneData")}</p>
                    </div>
                  )
                ) : videoError ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground gap-3 bg-black">
                    <AlertCircle className="w-10 h-10 text-red-400" />
                    <p className="text-sm text-red-300">{t("liveMonitoring.videoLoadError")}</p>
                    <p className="text-xs text-white/40">assets.mixkit.co</p>
                    <button
                      onClick={() => setVideoError(false)}
                      className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-colors"
                    >
                      {t("common.retry")}
                    </button>
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    className="absolute inset-0 w-full h-full object-cover"
                    src={VIDEO_URL}
                    autoPlay
                    muted
                    loop
                    playsInline
                    crossOrigin="anonymous"
                    onError={() => setVideoError(true)}
                  />
                )}

                {feedSource === "video" && showDetections && yoloDetections.map((det) => {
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
                    {display.droneId}
                  </div>
                </div>
                <div className="absolute top-4 right-4">
                  <div className={`px-3 py-2 backdrop-blur-sm text-white text-sm rounded-lg ${
                    display.zoneStatus === "Critical" ? "bg-red-600/80" :
                    display.zoneStatus === "Risk" ? "bg-yellow-600/80" :
                    "bg-green-600/80"
                  }`}>
                    {display.zoneStatus}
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
                    ALT: {display.altitude.toFixed(0)}m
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
                {yoloStatus === "active" && !yoloSimulated && (
                  <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">{t("common.active")}</span>
                )}
                {yoloStatus === "active" && yoloSimulated && (
                  <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">SIMULATION</span>
                )}
                {yoloStatus === "error" && (
                  <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full">{t("common.unavailable")}</span>
                )}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeDetectionsList.map((det) => {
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
                {activeDetectionsList.length === 0 && (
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
                  <span className="text-sm font-medium text-foreground">{display.battery}%</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("dashboard.altitude")}</span>
                  <span className="text-sm font-medium text-foreground">{display.altitude} m</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("liveMonitoring.speed")}</span>
                  <span className="text-sm font-medium text-foreground">{display.speed} km/h</span>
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
                    <p className="font-medium text-foreground">{display.temperature}°C</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <Wind className="w-5 h-5 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">{t("liveMonitoring.humidity")}</p>
                    <p className="font-medium text-foreground">{display.humidity}%</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <Wind className="w-5 h-5 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">{t("liveMonitoring.windSpeed")}</p>
                    <p className="font-medium text-foreground">{display.wind} km/h</p>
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
                  <span className="text-sm font-medium text-foreground">{activeDetectionsList.length}</span>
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
