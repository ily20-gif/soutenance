import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  Calendar,
  Clock,
  MapPin,
  Plus,
  Edit3,
  Trash2,
  CheckCircle,
  X,
  AlertCircle,
} from "lucide-react";

type Inspection = {
  id: string;
  fieldId: string;
  title: string;
  date: string;
  notes: string | null;
  status: string;
  createdAt: string;
  completedAt: string | null;
  field: { id: string; name: string };
};

type FieldOption = { id: string; name: string };

export function Inspections() {
  const { t } = useTranslation();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [fields, setFields] = useState<FieldOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState("");

  const [formData, setFormData] = useState({
    fieldId: "",
    title: "",
    date: "",
    notes: "",
  });

  const fetchInspections = useCallback(() => {
    fetch("http://localhost:3000/api/inspections")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setInspections(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchInspections();
    fetch("http://localhost:3000/api/fields")
      .then((r) => r.json())
      .then((data: any[]) => {
        if (Array.isArray(data)) {
          setFields(data.map((f: any) => ({ id: f.id, name: f.name })));
          if (data.length > 0 && !formData.fieldId) {
            setFormData((prev) => ({ ...prev, fieldId: data[0].id }));
          }
        }
      })
      .catch(() => {});
  }, [fetchInspections]);

  const resetForm = () => {
    setFormData({ fieldId: fields[0]?.id || "", title: "", date: "", notes: "" });
    setEditingId(null);
    setFormError("");
    setShowForm(false);
  };

  const openEdit = (inspection: Inspection) => {
    setFormData({
      fieldId: inspection.fieldId,
      title: inspection.title,
      date: new Date(inspection.date).toISOString().slice(0, 16),
      notes: inspection.notes || "",
    });
    setEditingId(inspection.id);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!formData.title || !formData.date) {
      setFormError(t("common.required") || "Title and date are required");
      return;
    }

    try {
      const url = editingId
        ? `http://localhost:3000/api/inspections/${editingId}`
        : "http://localhost:3000/api/inspections";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        resetForm();
        fetchInspections();
      } else {
        const err = await res.json();
        setFormError(err.message || t("common.error"));
      }
    } catch {
      setFormError(t("common.error"));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t("common.confirmDelete") || "Delete this inspection?")) return;
    try {
      const res = await fetch(`http://localhost:3000/api/inspections/${id}`, { method: "DELETE" });
      if (res.ok) fetchInspections();
    } catch {}
  };

  const handleComplete = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:3000/api/inspections/${id}/complete`, { method: "PATCH" });
      if (res.ok) fetchInspections();
    } catch {}
  };

  const activeInspections = inspections.filter((i) => i.status !== "completed");
  const completedInspections = inspections.filter((i) => i.status === "completed");

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "scheduled":
        return "bg-primary/10 text-primary border-primary/20";
      case "in_progress":
        return "bg-warning/10 text-warning border-warning/20";
      case "completed":
        return "bg-success/10 text-success border-success/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2">{t("inspections.title") || "Inspections"}</h1>
            <p className="text-muted-foreground">{t("inspections.subtitle") || "Schedule and manage field inspections"}</p>
          </div>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="px-4 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all shadow-md flex items-center gap-2 font-medium"
          >
            <Plus className="w-5 h-5" />
            <span>{t("inspections.newInspection") || "New Inspection"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm">
            <p className="text-3xl text-foreground font-bold mb-1">{inspections.length}</p>
            <p className="text-sm text-muted-foreground">{t("inspections.total") || "Total"}</p>
          </div>
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm">
            <p className="text-3xl text-warning font-bold mb-1">{activeInspections.length}</p>
            <p className="text-sm text-muted-foreground">{t("inspections.active") || "Active"}</p>
          </div>
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm">
            <p className="text-3xl text-success font-bold mb-1">{completedInspections.length}</p>
            <p className="text-sm text-muted-foreground">{t("inspections.completed") || "Completed"}</p>
          </div>
        </div>

        {showForm && (
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold text-lg">
                {editingId ? (t("inspections.edit") || "Edit Inspection") : (t("inspections.new") || "New Inspection")}
              </h3>
              <button onClick={resetForm} className="p-2 hover:bg-muted rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="w-4 h-4" />
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-foreground font-medium mb-2 text-sm">{t("common.field")}</label>
                <select
                  value={formData.fieldId}
                  onChange={(e) => setFormData({ ...formData, fieldId: e.target.value })}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  disabled={!!editingId}
                >
                  {fields.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-foreground font-medium mb-2 text-sm">{t("inspections.title") || "Title"}</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-foreground font-medium mb-2 text-sm">{t("inspections.dateTime") || "Date & Time"}</label>
                <input
                  type="datetime-local"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                />
              </div>
              <div>
                <label className="block text-foreground font-medium mb-2 text-sm">{t("inspections.notes") || "Notes"}</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all font-medium"
                >
                  {editingId ? (t("common.save") || "Save") : (t("inspections.create") || "Create")}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-6 py-3 bg-muted text-foreground rounded-xl hover:bg-muted/80 transition-all font-medium"
                >
                  {t("common.cancel") || "Cancel"}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeInspections.length > 0 && (
          <div className="mb-6">
            <h2 className="text-xl text-foreground font-semibold mb-4">{t("inspections.scheduled") || "Scheduled Inspections"}</h2>
            <div className="space-y-3">
              {activeInspections.map((inspection) => (
                <div key={inspection.id} className="bg-card p-5 rounded-xl border border-border shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1">
                      <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Calendar className="w-6 h-6 text-primary" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-foreground font-semibold">{inspection.title}</h3>
                          <span className={`px-2 py-0.5 text-xs rounded-full border ${getStatusBadge(inspection.status)}`}>
                            {inspection.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {inspection.field?.name || inspection.fieldId}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {new Date(inspection.date).toLocaleString()}
                          </span>
                        </div>
                        {inspection.notes && (
                          <p className="text-sm text-muted-foreground mt-2">{inspection.notes}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleComplete(inspection.id)} className="p-2 bg-success/10 text-success rounded-lg hover:bg-success/20 transition-colors" title="Complete">
                        <CheckCircle className="w-4 h-4" />
                      </button>
                      <button onClick={() => openEdit(inspection)} className="p-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors" title="Edit">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(inspection.id)} className="p-2 bg-destructive/10 text-destructive rounded-lg hover:bg-destructive/20 transition-colors" title="Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {completedInspections.length > 0 && (
          <div>
            <h2 className="text-xl text-foreground font-semibold mb-4">{t("inspections.completed") || "Completed"}</h2>
            <div className="space-y-3">
              {completedInspections.map((inspection) => (
                <div key={inspection.id} className="bg-card p-4 rounded-xl border border-border shadow-sm opacity-75">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-success/10 rounded-xl flex items-center justify-center flex-shrink-0">
                      <CheckCircle className="w-5 h-5 text-success" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-foreground font-medium line-through">{inspection.title}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {inspection.field?.name || inspection.fieldId}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(inspection.date).toLocaleString()}
                        </span>
                        {inspection.completedAt && (
                          <span className="text-success">
                            {t("inspections.completedOn") || "Completed"} {new Date(inspection.completedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <button onClick={() => handleDelete(inspection.id)} className="p-2 bg-destructive/10 text-destructive rounded-lg hover:bg-destructive/20 transition-colors" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {inspections.length === 0 && !loading && (
          <div className="bg-card p-12 rounded-xl border border-border shadow-sm text-center">
            <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-foreground font-medium text-lg mb-2">{t("common.noData")}</p>
            <button
              onClick={() => { resetForm(); setShowForm(true); }}
              className="px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all font-medium inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              {t("inspections.scheduleFirst") || "Schedule First Inspection"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
