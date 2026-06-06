const prisma = require("../prisma/client");

exports.getLatestTelemetry = async (req, res) => {
  try {
    const frame = await prisma.telemetryFrame.findFirst({
      orderBy: {
        timestamp: "desc",
      },
    });

    if (!frame) {
      return res.status(404).json({
        success: false,
        message: "No telemetry found",
      });
    }

    res.json({
      timestamp: frame.timestamp,
      zone: frame.zone,
      battery_pct: frame.batteryPct,
      altitude_m: frame.altitudeM,
      temperature_c: frame.temperatureC,
      humidity_pct: frame.humidityPct,
      wind_kmh: frame.windKmh,
      speed_kmh: frame.speedKmh,
      ndvi: frame.ndvi,
      zone_status: frame.zoneStatus,
      detection: null,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};