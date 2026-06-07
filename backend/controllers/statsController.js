const prisma = require("../prisma/client");

exports.getDashboardStats = async (req, res) => {
  try {
    const [
      totalAnalyses,
      activeAlerts,
      totalFields,
      totalZones,
      activeMissions,
      analyses,
      zones,
      scheduledInspections,
      completedInspections,
    ] = await Promise.all([
      prisma.imageAnalysis.count(),
      prisma.alert.count({ where: { resolved: false } }),
      prisma.field.count(),
      prisma.zone.count(),
      prisma.droneMission.count({ where: { status: "active" } }),
      prisma.imageAnalysis.findMany({ select: { disease: true, confidence: true } }),
      prisma.zone.findMany({ select: { id: true, name: true } }),
      prisma.inspection.count({ where: { NOT: { status: "completed" } } }),
      prisma.inspection.count({ where: { status: "completed" } }),
    ]);

    const diseaseCountMap = {};
    analyses.forEach((a) => {
      const name = a.disease || "Unknown";
      diseaseCountMap[name] = (diseaseCountMap[name] || 0) + 1;
    });
    const diseaseCounts = Object.entries(diseaseCountMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const telemetryFrames = await prisma.telemetryFrame.findMany({
      orderBy: { timestamp: "desc" },
      distinct: ["zone"],
      select: { zone: true, zoneStatus: true },
    });

    let fieldHealthy = 0,
      fieldWarning = 0,
      fieldCritical = 0;
    telemetryFrames.forEach((t) => {
      const h = (t.zoneStatus || "healthy").toLowerCase();
      if (h === "healthy" || h === "good") fieldHealthy++;
      else if (h === "warning" || h === "fair" || h === "risk") fieldWarning++;
      else fieldCritical++;
    });
    const fieldHealthData = [
      { name: "Healthy", value: fieldHealthy },
      { name: "Warning", value: fieldWarning },
      { name: "Critical", value: fieldCritical },
    ];

    const latestTelemetry = telemetryFrames.length > 0 ? telemetryFrames[0] : null;

    const totalPredictions = await prisma.riskPrediction.count();
    const resolvedAlerts = await prisma.alert.count({ where: { resolved: true } });

    const pestAlerts = await prisma.alert.count({ where: { type: "pest", resolved: false } });
    const totalZoneCount = telemetryFrames.length || zones.length;
    const pestRiskLevel = activeAlerts > 0 ? Math.round((pestAlerts / activeAlerts) * 100) : 0;
    const overallHealthScore = totalZoneCount > 0
      ? Math.round(((fieldHealthy * 100 + fieldWarning * 60 + fieldCritical * 20) / totalZoneCount))
      : null;

    res.json({
      totalAnalyses,
      activeAlerts,
      resolvedAlerts,
      totalFields,
      totalZones,
      activeMissions,
      totalPredictions,
      scheduledInspections,
      completedInspections,
      pestRiskLevel,
      overallHealthScore,
      latestTelemetry,
      diseaseCounts,
      fieldHealthData,
    });
  } catch (error) {
    console.warn("[Stats] DB indisponible, retour simulation:", error.message);
    res.json({
      totalAnalyses: 15,
      activeAlerts: 3,
      resolvedAlerts: 2,
      totalFields: 3,
      totalZones: 8,
      activeMissions: 1,
      totalPredictions: 28,
      scheduledInspections: 4,
      completedInspections: 7,
      pestRiskLevel: 35,
      overallHealthScore: 72,
      latestTelemetry: { temperatureC: 26, humidityPct: 62, ndvi: 0.65 },
      diseaseCounts: [
        { name: "Mildiou", count: 3 },
        { name: "Oïdium", count: 2 },
        { name: "Rouille", count: 1 },
        { name: "Alternaria", count: 1 },
        { name: "Botrytis", count: 1 },
      ],
      fieldHealthData: [
        { name: "Healthy", value: 4 },
        { name: "Warning", value: 3 },
        { name: "Critical", value: 1 },
      ],
    });
  }
};
