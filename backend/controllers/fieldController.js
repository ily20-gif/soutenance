const prisma = require("../prisma/client");

exports.getFields = async (req, res) => {
  try {
    const fields = await prisma.field.findMany({
      include: {
        zones: true,
        plantings: { include: { cropType: true }, orderBy: { plantedAt: "desc" }, take: 1 },
        _count: { select: { alerts: true, analyses: true } },
      },
    });
    res.json(fields);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getFieldById = async (req, res) => {
  try {
    const field = await prisma.field.findUnique({
      where: { id: req.params.id },
      include: {
        zones: true,
        plantings: { include: { cropType: true } },
        missions: { include: { telemetry: { orderBy: { timestamp: "desc" }, take: 5 } }, orderBy: { startedAt: "desc" }, take: 1 },
        analyses: { orderBy: { createdAt: "desc" }, take: 10 },
        alerts: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    if (!field) return res.status(404).json({ success: false, message: "Champ non trouvé" });
    res.json(field);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getZones = async (req, res) => {
  try {
    const zones = await prisma.zone.findMany({
      include: {
        field: true,
        _count: {
          select: {
            detections: true,
          },
        },
      },
    });

    const result = await Promise.all(
      zones.map(async (zone) => {
        const telemetry = await prisma.telemetryFrame.findFirst({
          where: {
            zone: zone.name,
          },
          orderBy: {
            timestamp: "desc",
          },
        });

        return {
          id: zone.id,
          name: zone.name,
          field: zone.field.name,

          detections: zone._count.detections,

          ndvi: telemetry?.ndvi ?? 0,

          status: telemetry?.zoneStatus ?? "Unknown",

          batteryPct: telemetry?.batteryPct ?? 0,

          temperatureC: telemetry?.temperatureC ?? 0,

          humidityPct: telemetry?.humidityPct ?? 0,

          windKmh: telemetry?.windKmh ?? 0,

          timestamp: telemetry?.timestamp ?? null,
        };
      })
    );

    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

exports.getZoneStats = async (req, res) => {
  try {
    const frames = await prisma.telemetryFrame.findMany({
      distinct: ["zone"],
      orderBy: {
        timestamp: "desc",
      },
    });

    const healthy = frames.filter(
      (f) => f.zoneStatus === "Healthy"
    ).length;

    const risk = frames.filter(
      (f) => f.zoneStatus === "Risk"
    ).length;

    const critical = frames.filter(
      (f) => f.zoneStatus === "Critical"
    ).length;

    res.json({
      healthy,
      risk,
      critical,
      total: frames.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
