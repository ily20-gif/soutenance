const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const http = require("http");
const { Server } = require("socket.io");

const unifiedRoutes = require("./routes/unifiedRoutes");
const predictRoutes = require("./routes/predictRoutes");
const riskRoutes = require("./routes/riskRoutes");
const droneRoutes = require("./routes/droneRoutes");
const analysisRoutes = require("./routes/analysisRoutes");
const alertRoutes = require("./routes/alertRoutes");
const fieldRoutes = require("./routes/fieldRoutes");
const statsRoutes = require("./routes/statsRoutes");
const telemetryRoutes = require("./routes/telemetryRoutes");
const inspectionRoutes = require("./routes/inspectionRoutes");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: ["http://localhost:5173", "http://localhost:3000"] },
});

app.use(cors({ origin: ["http://localhost:5173", "http://localhost:3000"] }));
app.use(express.json({ limit: "50mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")))

app.use("/api", unifiedRoutes);
app.use("/api", predictRoutes);
app.use("/api", riskRoutes);
app.use("/api", droneRoutes);
app.use("/api", analysisRoutes);
app.use("/api", alertRoutes);
app.use("/api", fieldRoutes);
app.use("/api", statsRoutes);
app.use("/api/telemetry", telemetryRoutes);
app.use("/api", inspectionRoutes);

// Recommendation endpoint — serves data from recommendation.json
const recommendationData = JSON.parse(
  fs.readFileSync(path.join(__dirname, "recommendation.json"), "utf-8")
);

app.get("/api/recommendation/:key", (req, res) => {
  const searchKey = req.params.key.toLowerCase().replace(/[\s_-]+/g, "_");
  const exactMatch = recommendationData[req.params.key];
  if (exactMatch) return res.json(exactMatch);

  const normalized = Object.keys(recommendationData).find(
    (k) => k.toLowerCase() === searchKey
  );
  if (normalized) return res.json(recommendationData[normalized]);

  const partial = Object.keys(recommendationData).find((k) => {
    const normalizedKey = k.toLowerCase().replace(/[\s_-]+/g, "_");
    return normalizedKey.includes(searchKey) || searchKey.includes(normalizedKey);
  });
  if (partial) return res.json(recommendationData[partial]);

  res.status(404).json({
    success: false,
    message: "Recommendation not found",
    fallback: {
      severity: "Unknown",
      category: "General",
      description: "Consultez un expert agricole pour des recommandations spécifiques.",
      recommendations: ["Consult an agricultural expert for specific recommendations"],
      fertilizer: "Consulter un expert",
      watering: "Normal",
    },
  });
});

// Seed endpoint
app.post("/api/seed", async (req, res) => {
  try {
    await require("./seed")();
    res.json({ success: true, message: "Base de données initialisée" });
  } catch (e) {
    console.error("Seed error:", e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// Disease information endpoint — serves data from diseases.json
const diseasesData = JSON.parse(
  fs.readFileSync(path.join(__dirname, "diseases.json"), "utf-8")
);

app.get("/api/diseases", (req, res) => {
  res.json(diseasesData);
});

app.get("/api/diseases/:name", (req, res) => {
  const diseaseName = req.params.name;
  const exactMatch = diseasesData[diseaseName];
  if (exactMatch) return res.json(exactMatch);

  const normalized = Object.keys(diseasesData).find(
    (k) => k.toLowerCase() === diseaseName.toLowerCase()
  );
  if (normalized) return res.json(diseasesData[normalized]);

  const partial = Object.keys(diseasesData).find(
    (k) => k.toLowerCase().includes(diseaseName.toLowerCase()) ||
           diseaseName.toLowerCase().includes(k.toLowerCase())
  );
  if (partial) return res.json(diseasesData[partial]);

  res.status(404).json({
    success: false,
    message: "Disease not found",
    fallback: {
      severity: "Unknown",
      monitoringFrequency: "Consult an expert",
      treatments: [],
      prevention: ["Consult an agricultural expert for specific recommendations"],
      recovery: ["Monitor the crop and consult a specialist"],
    },
  });
});

// Simulation endpoint — génère une trame drone, la sauvegarde en DB et crée des alertes si nécessaire
const prisma = require("./prisma/client");
const zones = ["A-1","A-2","A-3","B-1","B-2","B-3","C-1","C-2","C-3"];
const maladies = ["Late Blight","Powdery Mildew","Rust","Alternaria","Botrytis"];
const ravageurs = ["Aphid Colony","Colorado Beetle","Whitefly","Thrips"];
let tick = 0;

app.get("/api/trame", async (req, res) => {
  try {
    tick++;
    const temperature = 26 + 5 * Math.sin(tick / 8) + (Math.random() - 0.5) * 1.6;
    const humidite = Math.max(20, Math.min(100, 65 + 18 * Math.cos(tick / 10) + (Math.random() - 0.5) * 3));
    const ndvi = Math.round((0.2 + Math.random() * 0.75) * 100) / 100;
    const etat_zone = ndvi < 0.40 ? "Critical" : humidite > 75 && temperature > 25 ? "Risk" : "Healthy";
    const zone = zones[Math.floor(Math.random() * zones.length)];

    let detection = null;
    if (etat_zone === "Critical") {
      const isDisease = Math.random() < 0.65;
      detection = {
        label: isDisease ? maladies[Math.floor(Math.random() * maladies.length)] : ravageurs[Math.floor(Math.random() * ravageurs.length)],
        type: isDisease ? "Disease" : "Pest",
        confidence: Math.floor(68 + Math.random() * 28),
      };
    }

    const frame = await prisma.telemetryFrame.create({
      data: {
        missionId: "mission-01",
        zone,
        batteryPct: Math.max(5, Math.round((100 - tick * 0.05) * 10) / 10),
        altitudeM: Math.round((42 + (Math.random() - 0.5) * 2) * 10) / 10,
        temperatureC: Math.round(temperature * 10) / 10,
        humidityPct: Math.round(humidite * 10) / 10,
        windKmh: Math.round(Math.max(0, 8 + (Math.random() - 0.5) * 4) * 10) / 10,
        speedKmh: Math.round((12 + Math.random() * 6) * 10) / 10,
        ndvi,
        zoneStatus: etat_zone,
      },
    });

    if (detection) {
      await prisma.detection.create({
        data: {
          label: detection.label,
          type: detection.type,
          confidence: detection.confidence,
          telemetryFrameId: frame.id,
        },
      });

      const isCritical = detection.confidence >= 75;
      if (isCritical) {
        await prisma.alert.create({
          data: {
            fieldId: "field-a",
            type: detection.type === "Disease" ? "disease" : "pest",
            severity: detection.confidence >= 85 ? "critical" : "high",
            title: `${detection.label} détecté en ${zone}`,
            description: `Détection par drone: ${detection.label} (${detection.type}) avec ${detection.confidence}% de confiance. NDVI: ${ndvi}`,
          },
        });
      }
    }

    res.json({
      timestamp: new Date().toISOString(),
      zone,
      battery_pct: frame.batteryPct,
      altitude_m: frame.altitudeM,
      temperature_c: frame.temperatureC,
      humidity_pct: frame.humidityPct,
      wind_kmh: frame.windKmh,
      speed_kmh: frame.speedKmh,
      ndvi,
      zone_status: etat_zone,
      detection,
    });
  } catch (error) {
    console.error("[Trame] Error:", error.message);
    res.status(500).json({ success: false, message: "Erreur de génération de trame" });
  }
});



// WebSocket alert handling
io.on("connection", (socket) => {
  console.log(`[WS] Client connecté: ${socket.id}`);

  socket.on("alert:create", async (data) => {
    try {
      const prisma = require("./prisma/client");
      const alert = await prisma.alert.create({
        data: {
          fieldId: data.fieldId || "field-a",
          type: data.type,
          severity: data.severity,
          title: data.title,
          description: data.description,
        },
      });
      io.emit("alert:new", alert);
      console.log(`[WS] Alerte créée: ${alert.id}`);
    } catch (error) {
      console.error("[WS] Erreur création alerte:", error.message);
      socket.emit("alert:error", { message: error.message });
    }
  });

  socket.on("disconnect", () => {
    console.log(`[WS] Client déconnecté: ${socket.id}`);
  });
});

const PORT = 3000;

server.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
});
