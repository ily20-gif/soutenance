const prisma = require("../prisma/client");

exports.createMission = async (req, res) => {
  try {
    const { fieldId, droneId } = req.body;
    const mission = await prisma.droneMission.create({
      data: { fieldId, droneId: droneId || "DRONE-01", status: "active" },
    });
    res.json(mission);
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMissions = async (req, res) => {
  try {
    const missions = await prisma.droneMission.findMany({
      orderBy: { startedAt: "desc" },
      include: { _count: { select: { telemetry: true } } },
    });
    res.json(missions);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getActiveMission = async (req, res) => {
  try {
    const mission = await prisma.droneMission.findFirst({
      where: { status: "active" },
      include: {
        telemetry: { orderBy: { timestamp: "desc" }, take: 1 },
        _count: { select: { telemetry: true } },
      },
    });
    res.json(mission || {});
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.saveTelemetry = async (req, res) => {
  try {
    const {
      missionId, zone, batteryPct, altitudeM, temperatureC,
      humidityPct, windKmh, speedKmh, ndvi, zoneStatus, detection,
    } = req.body;

    const frame = await prisma.telemetryFrame.create({
      data: {
        missionId,
        zone,
        batteryPct,
        altitudeM,
        temperatureC,
        humidityPct,
        windKmh,
        speedKmh,
        ndvi,
        zoneStatus,
        detection: detection
          ? {
              create: {
                label: detection.label,
                type: detection.type,
                confidence: detection.confidence,
              },
            }
          : undefined,
      },
      include: { detection: true },
    });
    res.json(frame);
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getTelemetry = async (req, res) => {
  try {
    const { missionId, limit } = req.query;
    const frames = await prisma.telemetryFrame.findMany({
      where: missionId ? { missionId } : undefined,
      orderBy: { timestamp: "desc" },
      take: Number(limit) || 100,
      include: { detection: true },
    });
    res.json(frames);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
