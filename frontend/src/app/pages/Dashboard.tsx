import {
  AlertTriangle,
  Bug,
  Leaf,
  Activity,
  TrendingUp,
  Eye,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from "recharts";

type Stats = {
  totalAnalyses: number;
  activeAlerts: number;
  resolvedAlerts: number;
  totalFields: number;
  totalZones: number;
  activeMissions: number;
  totalPredictions: number;
  scheduledInspections: number;
  completedInspections: number;
  pestRiskLevel: number;
  overallHealthScore: number | null;
  latestTelemetry: {
    temperatureC: number;
    humidityPct: number;
    ndvi: number;
  } | null;
  diseaseCounts: { name: string; count: number }[];
  fieldHealthData: { name: string; value: number }[];
};

type RecentDetection = {
  disease: string;
  fieldId: string;
  confidence: number;
  createdAt: string;
  severity: string;
};

const COLORS: Record<string, string> = {
  Healthy: "#22c55e",
  Warning: "#f59e0b",
  Critical: "#ef4444",
};

export function Dashboard() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentDetections, setRecentDetections] = useState<RecentDetection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("http://localhost:3000/api/analyses?limit=5").then(r => r.json()).catch(() => []),
      fetch("http://localhost:3000/api/stats").then(r => r.json()).catch(() => null),
    ]).then(([analyses, statsData]) => {
      if (Array.isArray(analyses)) {
        setRecentDetections(
          analyses.map((a: RecentDetection) => ({
            ...a,
            severity: a.confidence > 80 ? "high" : "medium",
          }))
        );
      }
      if (statsData) setStats(statsData);
      setLoading(false);
    });
  }, []);

  const healthScore = stats?.overallHealthScore;

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-[1600px] mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2">{t("dashboard.title")}</h1>
          <p className="text-muted-foreground">{t("dashboard.subtitle")}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
                <Activity className="w-6 h-6 text-primary" />
              </div>
              <div className="flex items-center gap-1 text-success text-sm">
                <TrendingUp className="w-4 h-4" />
                <span>+12%</span>
              </div>
            </div>
            <h3 className="text-muted-foreground text-sm mb-1">{t("dashboard.totalPredictions")}</h3>
            <p className="text-3xl text-foreground font-semibold">
              {stats?.totalPredictions ?? (loading ? <span className="animate-pulse">—</span> : 0)}
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-destructive/10 rounded-xl flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-destructive" />
              </div>
              <div className="px-2 py-1 bg-destructive/10 text-destructive text-xs rounded-full">{t("common.active")}</div>
            </div>
            <h3 className="text-muted-foreground text-sm mb-1">{t("dashboard.activeAlerts")}</h3>
            <p className="text-3xl text-foreground font-semibold">
              {stats?.activeAlerts ?? (loading ? <span className="animate-pulse">—</span> : 0)}
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-success/10 rounded-xl flex items-center justify-center">
                <Leaf className="w-6 h-6 text-success" />
              </div>
            </div>
            <h3 className="text-muted-foreground text-sm mb-1">{t("dashboard.fieldHealth")}</h3>
            <p className="text-3xl text-foreground font-semibold">
              {healthScore != null ? `${healthScore}%` : loading ? <span className="animate-pulse">—</span> : "—"}
            </p>
          </div>

          <div className="bg-card p-6 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-warning/10 rounded-xl flex items-center justify-center">
                <Bug className="w-6 h-6 text-warning" />
              </div>
            </div>
            <h3 className="text-muted-foreground text-sm mb-1">{t("dashboard.pestRiskLevel")}</h3>
            <p className="text-3xl text-foreground font-semibold">
              {stats?.pestRiskLevel !== undefined ? `${stats.pestRiskLevel}%` : loading ? <span className="animate-pulse">—</span> : "0%"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <h3 className="text-foreground font-semibold mb-4">{t("dashboard.diseasePestTrends")}</h3>
            {stats?.diseaseCounts && stats.diseaseCounts.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.diseaseCounts}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis allowDecimals={false} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", color: "hsl(var(--foreground))" }} />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-muted-foreground">
                <p>{t("common.noData")}</p>
              </div>
            )}
          </div>

          <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
            <h3 className="text-foreground font-semibold mb-4">{t("dashboard.fieldHealthScore")}</h3>
            {stats?.fieldHealthData && stats.fieldHealthData.some(d => d.value > 0) ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={stats.fieldHealthData.filter(d => d.value > 0)}
                    cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={4}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {stats.fieldHealthData.filter(d => d.value > 0).map((entry) => (
                      <Cell key={entry.name} fill={COLORS[entry.name] || "#888"} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", color: "hsl(var(--foreground))" }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-muted-foreground">
                <p>{t("common.noData")}</p>
              </div>
            )}
          </div>
        </div>

        <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
          <h3 className="text-foreground font-semibold mb-4">{t("dashboard.recentAIDetections")}</h3>
          <div className="space-y-3">
            {recentDetections.length > 0 ? recentDetections.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-muted/50 rounded-lg hover:bg-muted transition-colors">
                <div className="flex items-center gap-4">
                  <div className={`w-3 h-3 rounded-full ${item.severity === "high" ? "bg-destructive" : "bg-warning"}`} />
                  <div>
                    <p className="text-foreground font-medium">{item.disease}</p>
                    <p className="text-sm text-muted-foreground">{item.fieldId} • {new Date(item.createdAt).toLocaleTimeString()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-primary font-semibold">{item.confidence}%</p>
                  <p className="text-xs text-muted-foreground">{t("common.confidence")}</p>
                </div>
              </div>
            )) : (
              <p className="text-center py-8 text-muted-foreground">{t("common.noData")}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
            <p className="text-xs text-muted-foreground mb-1">{t("dashboard.scheduledInspections")}</p>
            <p className="text-2xl text-foreground font-semibold">{stats?.scheduledInspections ?? 0}</p>
          </div>
          <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
            <p className="text-xs text-muted-foreground mb-1">{t("dashboard.completedInspections")}</p>
            <p className="text-2xl text-foreground font-semibold">{stats?.completedInspections ?? 0}</p>
          </div>
          <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
            <p className="text-xs text-muted-foreground mb-1">{t("dashboard.resolvedAlerts")}</p>
            <p className="text-2xl text-foreground font-semibold">{stats?.resolvedAlerts ?? 0}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
