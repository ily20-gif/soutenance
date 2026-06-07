import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import {
  Search,
  Filter,
  Leaf,
  Bug,
  Download,
  Eye,
  TrendingUp,
  Calendar,
  FileText,
} from "lucide-react";
import { useTranslation } from "react-i18next";

type HistoryItem = {
  id: number;
  date: string;
  time: string;
  type: string;
  result: string;
  confidence: number;
  severity: string;
  zone: string;
  status: string;
  imagePath?: string | null;
};

export function History() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [historyData, setHistoryData] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");

  const SIM_HISTORY: HistoryItem[] = [
    { id: 1, date: "2026-06-07", time: "14:32:00", type: "Disease Detection", result: "Mildiou", confidence: 92, severity: "High", zone: "A-2", status: "critical" },
    { id: 2, date: "2026-06-07", time: "12:15:00", type: "Disease Detection", result: "Oïdium", confidence: 78, severity: "Medium", zone: "B-1", status: "warning" },
    { id: 3, date: "2026-06-06", time: "09:45:00", type: "Pest Detection", result: "Puceron", confidence: 85, severity: "High", zone: "B-3", status: "critical" },
    { id: 4, date: "2026-06-06", time: "08:00:00", type: "Disease Detection", result: "Rouille", confidence: 65, severity: "Low", zone: "C-2", status: "success" },
    { id: 5, date: "2026-06-05", time: "16:20:00", type: "Environmental Risk", result: "Stress Hydrique", confidence: 73, severity: "Medium", zone: "A-1", status: "warning" },
    { id: 6, date: "2026-06-05", time: "11:10:00", type: "Disease Detection", result: "Alternaria", confidence: 88, severity: "High", zone: "C-1", status: "critical" },
    { id: 7, date: "2026-06-04", time: "15:30:00", type: "Pest Detection", result: "Aleurode", confidence: 71, severity: "Medium", zone: "C-1", status: "warning" },
    { id: 8, date: "2026-06-04", time: "10:00:00", type: "Disease Detection", result: "Botrytis", confidence: 59, severity: "Low", zone: "A-3", status: "success" },
  ];

  useEffect(() => {
    fetch("http://localhost:3000/api/analyses")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setHistoryData(
            data.map(
              (a: {
                id: string;
                disease: string;
                confidence: number;
                severity: string;
                createdAt: string;
                imagePath?: string | null;
              }) => ({
                id: Number(new Date(a.createdAt).getTime()),
                date: new Date(a.createdAt).toISOString().split("T")[0],
                time: new Date(a.createdAt).toLocaleTimeString(),
                type: "Disease Detection",
                result: a.disease,
                confidence: a.confidence,
                severity: a.severity,
                zone: "—",
                status:
                  a.severity === "High"
                    ? "critical"
                    : a.severity === "Medium"
                      ? "warning"
                      : "success",
                imagePath: a.imagePath,
              }),
            ),
          );
        } else {
          setHistoryData(SIM_HISTORY);
        }
      })
      .catch(() => { setHistoryData(SIM_HISTORY); })
      .finally(() => setLoading(false));
  }, []);

  const filteredHistory = historyData.filter((item) => {
    const matchesSearch = item.result
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const matchesFilter =
      filterType === "all" || item.type.toLowerCase().includes(filterType);
    return matchesSearch && matchesFilter;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "critical":
        return "bg-destructive/10 border-destructive/20 text-destructive";
      case "warning":
        return "bg-warning/10 border-warning/20 text-warning";
      case "success":
        return "bg-success/10 border-success/20 text-success";
      default:
        return "bg-muted border-border text-muted-foreground";
    }
  };

  const getTypeIcon = (type: string) => {
    if (type.includes("Pest")) return Bug;
    if (type.includes("Environmental")) return TrendingUp;
    return Leaf;
  };

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2">
            {t("history.title")}
          </h1>
          <p className="text-muted-foreground">{t("history.subtitle")}</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <p className="text-3xl text-foreground font-bold mb-1">
              {historyData.length}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("history.totalAnalyses")}
            </p>
          </div>
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <p className="text-3xl text-destructive font-bold mb-1">
              {historyData.filter((h) => h.status === "critical").length}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("history.criticalCases")}
            </p>
          </div>
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <p className="text-3xl text-warning font-bold mb-1">
              {historyData.filter((h) => h.type === "Pest Detection").length}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("history.pestDetections")}
            </p>
          </div>
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <p className="text-3xl text-primary font-bold mb-1">
              {historyData.filter((h) => h.type === "Disease Detection").length}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("history.diseaseDetections")}
            </p>
          </div>
        </div>

        <div className="bg-card p-4 rounded-xl border border-border shadow-sm mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder={t("history.searchPlaceholder")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all"
              />
            </div>
            <div className="relative">
              <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="pl-12 pr-8 py-3 bg-input-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary transition-all appearance-none min-w-[200px]"
              >
                <option value="all">{t("history.allTypes")}</option>
                <option value="disease">{t("history.diseaseDetection")}</option>
                <option value="pest">{t("history.pestDetection")}</option>
                <option value="environmental">
                  {t("history.environmentalRisk")}
                </option>
              </select>
            </div>
            <button
              onClick={() => {
                const rows = filteredHistory.map((r) =>
                  [
                    r.date,
                    r.time,
                    r.type,
                    r.result,
                    r.confidence,
                    r.severity,
                    r.zone,
                  ].join(","),
                );
                const csv =
                  "Date,Time,Type,Result,Confidence,Severity,Zone\n" +
                  rows.join("\n");
                const blob = new Blob([csv], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `agrism-history-${new Date().toISOString().split("T")[0]}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-6 py-3 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-all shadow-md flex items-center justify-center gap-2 font-medium"
            >
              <Download className="w-5 h-5" />
              <span className="hidden md:inline">{t("history.exportCSV")}</span>
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {filteredHistory.map((item) => {
            const Icon = getTypeIcon(item.type);
            return (
              <div
                key={item.id}
                className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                  <div className="flex items-center gap-4 lg:w-48">
                    <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Icon className="w-7 h-7 text-primary" />
                    </div>
                    <div className="lg:hidden">
                      <p className="text-sm text-muted-foreground">
                        {item.type}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.date} • {item.time}
                      </p>
                    </div>
                  </div>

                  <div className="hidden lg:block lg:w-36">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Calendar className="w-4 h-4" />
                      <span className="text-sm">{item.date}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{item.time}</p>
                  </div>

                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground mb-1 lg:hidden">
                      {item.type}
                    </p>
                    <h3 className="text-foreground font-semibold mb-2">
                      {item.result}
                    </h3>
                    <div className="flex items-center gap-4 flex-wrap text-sm">
                      <span className="text-muted-foreground">
                        {t("history.zoneLabel")}{" "}
                        <span className="text-foreground font-medium">
                          {item.zone}
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        {t("history.confidenceLabel")}{" "}
                        <span className="text-primary font-semibold">
                          {item.confidence}%
                        </span>
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full border ${getStatusColor(item.status)}`}
                      >
                        {item.severity}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        console.log(item.imagePath);
                        console.log(`http://localhost:3000/${item.imagePath}`);
                        navigate("/result", {
                          state: {
                            disease: item.result,
                            confidence: item.confidence,
                            image: item.imagePath
                              ? `http://localhost:3000/${item.imagePath.replace(/\\/g, "/")}`
                              : "",
                          },
                        });
                      }}
                      className="px-4 py-2 bg-muted hover:bg-muted/80 text-foreground rounded-xl transition-colors flex items-center gap-2 font-medium"
                    >
                      <Eye className="w-4 h-4" />
                      <span className="hidden xl:inline">
                        {t("common.view")}
                      </span>
                    </button>
                    <button
                      onClick={() => {
                        const pw = window.open("", "_blank");
                        if (!pw) return;
                        pw.document
                          .write(`<html><head><title>Rapport AGRISM - ${item.result}</title>
                        <style>body{font-family:Arial,sans-serif;padding:40px;color:#333}
                        h1{color:#166534;border-bottom:2px solid #166534;padding-bottom:10px}
                        .section{margin:20px 0;padding:15px;background:#f9fafb;border-radius:8px}
                        .label{color:#666;font-size:12px;text-transform:uppercase}
                        .value{font-size:18px;font-weight:bold}
                        .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
                        footer{margin-top:30px;font-size:11px;color:#999;border-top:1px solid #ddd;padding-top:10px}
                        </style></head><body>
                        <h1>Rapport d'Analyse</h1>
                        <p>AGRISM - ${new Date(item.date).toLocaleDateString("fr-FR")}</p>
                        <div class="section">
                          <h2>Détails</h2>
                          <div class="grid">
                            <div><div class="label">Type</div><div class="value">${item.type}</div></div>
                            <div><div class="label">Résultat</div><div class="value">${item.result}</div></div>
                            <div><div class="label">Confiance</div><div class="value">${item.confidence}%</div></div>
                            <div><div class="label">Sévérité</div><div class="value">${item.severity}</div></div>
                            <div><div class="label">Zone</div><div class="value">${item.zone}</div></div>
                            <div><div class="label">Date</div><div class="value">${item.date} ${item.time}</div></div>
                          </div>
                        </div>
                        <footer>Généré par AGRISM — Système de Surveillance Agricole Intelligent</footer>
                        </body></html>`);
                        pw.document.close();
                        pw.focus();
                        setTimeout(() => pw.print(), 500);
                      }}
                      className="p-2 bg-muted hover:bg-muted/80 text-foreground rounded-xl transition-colors"
                      title={t("fieldMap.generateReport")}
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {historyData.length === 0 && !loading && (
          <div className="bg-card p-12 rounded-xl border border-border shadow-sm text-center">
            <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Search className="w-10 h-10 text-muted-foreground" />
            </div>
            <p className="text-foreground font-medium mb-2 text-lg">
              {t("common.noData")}
            </p>
          </div>
        )}

        {filteredHistory.length === 0 && historyData.length > 0 && (
          <div className="bg-card p-12 rounded-xl border border-border shadow-sm text-center">
            <div className="w-20 h-20 bg-muted rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Search className="w-10 h-10 text-muted-foreground" />
            </div>
            <p className="text-foreground font-medium mb-2 text-lg">
              {t("common.noResults")}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("common.noResultsHint")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}