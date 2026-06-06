const express = require("express");
const router = express.Router();
const inspectionController = require("../controllers/inspectionController");

router.get("/inspections", inspectionController.getInspections);
router.get("/inspections/:id", inspectionController.getInspectionById);
router.post("/inspections", inspectionController.createInspection);
router.put("/inspections/:id", inspectionController.updateInspection);
router.delete("/inspections/:id", inspectionController.deleteInspection);
router.patch("/inspections/:id/complete", inspectionController.completeInspection);

module.exports = router;
