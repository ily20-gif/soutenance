const prisma = require("../prisma/client");

exports.getAlerts = async (req, res) => {
  try {
    const { fieldId, resolved } = req.query;
    const alerts = await prisma.alert.findMany({
      where: {
        ...(fieldId ? { fieldId } : {}),
        ...(resolved !== undefined ? { resolved: resolved === "true" } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(alerts);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createAlert = async (req, res) => {
  try {
    const { fieldId, type, severity, title, description } = req.body;
    const alert = await prisma.alert.create({
      data: { fieldId, type, severity, title, description },
    });
    res.json(alert);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.resolveAlert = async (req, res) => {
  try {
    const { id } = req.params;
    const alert = await prisma.alert.update({
      where: { id },
      data: { resolved: true, resolvedAt: new Date() },
    });
    res.json(alert);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.autoCreateFromDetection = async ({ fieldId, type, label, confidence, zone }) => {
  try {
    const severity = confidence >= 85 ? "critical" : confidence >= 70 ? "high" : "medium";
    const alertType = type === "Disease" ? "disease" : "pest";
    await prisma.alert.create({
      data: {
        fieldId: fieldId || "field-a",
        type: alertType,
        severity,
        title: `${label} détecté${zone ? ` en ${zone}` : ""}`,
        description: `Détection automatique: ${label} (${type}) avec ${confidence}% de confiance.`,
      },
    });
  } catch (error) {
    console.error("[AlertController] Auto-create error:", error.message);
  }
};
