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
    res.status(500).json({ success: false, message: error.message });
  }
};
