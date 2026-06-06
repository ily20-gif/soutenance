const prisma = require("../prisma/client");

exports.getInspections = async (req, res) => {
  try {
    const { fieldId, status } = req.query;
    const inspections = await prisma.inspection.findMany({
      where: {
        ...(fieldId ? { fieldId } : {}),
        ...(status ? { status } : {}),
      },
      include: { field: { select: { id: true, name: true } } },
      orderBy: { date: "desc" },
    });
    res.json(inspections);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getInspectionById = async (req, res) => {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: req.params.id },
      include: { field: { select: { id: true, name: true } } },
    });
    if (!inspection) return res.status(404).json({ success: false, message: "Inspection not found" });
    res.json(inspection);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createInspection = async (req, res) => {
  try {
    const { fieldId, title, date, notes } = req.body;
    if (!fieldId || !title || !date) {
      return res.status(400).json({ success: false, message: "fieldId, title, and date are required" });
    }
    const inspection = await prisma.inspection.create({
      data: { fieldId, title, date: new Date(date), notes },
    });
    res.status(201).json(inspection);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateInspection = async (req, res) => {
  try {
    const { title, date, notes, status } = req.body;
    const data = {};
    if (title !== undefined) data.title = title;
    if (date !== undefined) data.date = new Date(date);
    if (notes !== undefined) data.notes = notes;
    if (status !== undefined) data.status = status;
    if (status === "completed") data.completedAt = new Date();

    const inspection = await prisma.inspection.update({
      where: { id: req.params.id },
      data,
    });
    res.json(inspection);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteInspection = async (req, res) => {
  try {
    await prisma.inspection.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: "Inspection deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.completeInspection = async (req, res) => {
  try {
    const inspection = await prisma.inspection.update({
      where: { id: req.params.id },
      data: { status: "completed", completedAt: new Date() },
    });
    res.json(inspection);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
