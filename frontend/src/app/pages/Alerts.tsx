import { useState, useEffect, useCallback, useRef } from "react";
import { AlertTriangle, Bug, Cloud, Bell, CheckCircle, Settings as SettingsIcon, RefreshCw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type AlertItem, getAlerts, subscribe, resolveAlert as storeResolve } from "../../shared/alertStore";

export function Alerts() {
  const { t } = useTranslation();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState<string | null>(null);
  const [detailAlert, setDetailAlert] = useState<AlertItem | null>(null);
  const backendCache = useRef<AlertItem[]>([]);

  const SIM_ALERTS: AlertItem[] = [
    { id: "sim-1", type: "disease", severity: "critical", title: "Mildiou détecté en Zone A-2", description: "Infection fongique sévère sur les plants de tomates. Confiance: 92%. Action immédiate requise.", resolved: false, createdAt: new Date().toISOString() },
    { id: "sim-2", type: "pest", severity: "high", title: "Risque parasitaire élevé en Zone B-3", description: "Les conditions météo favorisent l'activité des pucerons. Température: 28°C, Humidité: 75%.", resolved: false, createdAt: new Date(Date.now() - 3600000).toISOString() },
    { id: "sim-3", type: "weather", severity: "medium", title: "Fortes précipitations attendues", description: "Préparez les systèmes de drainage. Précipitations prévues: 50mm dans les prochaines 24h.", resolved: false, createdAt: new Date(Date.now() - 7200000).toISOString() },
    { id: "sim-4", type: "disease", severity: "high", title: "Oïdium en phase précoce", description: "Repéré sur les feuilles de concombre en Zone B-1. Appliquez un fongicide préventif.", resolved: true, createdAt: new Date(Date.now() - 86400000).toISOString() },
    { id: "sim-5", type: "pest", severity: "medium", title: "Activité parasitaire modérée", description: "Population d'aleurodes en augmentation en Zone C-1. Surveillez et préparez des mesures de contrôle.", resolved: true, createdAt: new Date(Date.now() - 172800000).toISOString() },
  ];

  function mergeAndSet(local: AlertItem[], backend: AlertItem[]) {
    const combined = [...local, ...backend];
    const seen = new Set<string>();
    const deduped: AlertItem[] = [];
    for (const a of combined) {
      const key = `${a.title}|${a.description}`;
      if (!seen.has(key)) { seen.add(key); deduped.push(a); }
    }
    deduped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    setAlerts(deduped.length > 0 ? deduped : SIM_ALERTS);
    setLoading(false);
  }

  const fetchAlerts = useCallback(() => {
    fetch("http://localhost:3000/api/alerts")
      .then((r) => r.json())
      .then((data) => {
        const backend = Array.isArray(data) ? data : [];
        backendCache.current = backend;
        mergeAndSet(getAlerts(), backend);
      })
      .catch(() => {
        backendCache.current = [];
        mergeAndSet(getAlerts(), []);
      });
  }, []);

  useEffect(() => {
    fetchAlerts();
    const unsub = subscribe(() => {
      mergeAndSet(getAlerts(), backendCache.current);
    });
    const interval = setInterval(fetchAlerts, 10000);
    return () => { unsub(); clearInterval(interval); };
  }, [fetchAlerts]);

  const handleResolve = async (id: string) => {
    setResolving(id);
    if (id.startsWith("local-") || id.startsWith("sim-")) {
      if (id.startsWith("local-")) storeResolve(id);
      setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, resolved: true } : a));
    } else {
      try {
        const res = await fetch(`http://localhost:3000/api/alerts/${id}/resolve`, { method: "PATCH" });
        if (res.ok) fetchAlerts();
      } catch {}
    }
    setResolving(null);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical":
        return "from-destructive/20 to-destructive/10 border-destructive";
      case "high":
        return "from-warning/20 to-warning/10 border-warning";
      case "medium":
        return "from-primary/20 to-primary/10 border-primary";
      default:
        return "from-muted to-muted border-border";
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "pest":
        return Bug;
      case "disease":
        return AlertTriangle;
      case "weather":
        return Cloud;
      default:
        return Bell;
    }
  };

  const activeAlerts = alerts.filter((alert) => !alert.resolved);
  const resolvedAlerts = alerts.filter((alert) => alert.resolved);

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2">
              {t("alerts.title")}
            </h1>
            <p className="text-muted-foreground">
              {t("alerts.subtitle")}
            </p>
          </div>
          <button onClick={fetchAlerts} className="p-2 bg-card border border-border rounded-lg hover:bg-muted transition-colors">
            <RefreshCw className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-destructive/10 rounded-xl flex items-center justify-center">
                <Bell className="w-6 h-6 text-destructive" />
              </div>
              <div>
                <p className="text-3xl text-foreground font-bold">{activeAlerts.length}</p>
                <p className="text-sm text-muted-foreground">{t("alerts.activeAlerts")}</p>
              </div>
            </div>
          </div>

          <div className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-success/10 rounded-xl flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-success" />
              </div>
              <div>
                <p className="text-3xl text-foreground font-bold">{resolvedAlerts.length}</p>
                <p className="text-sm text-muted-foreground">{t("alerts.resolved")}</p>
              </div>
            </div>
          </div>

          <div className="bg-card p-5 rounded-xl border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-warning/10 rounded-xl flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-warning" />
              </div>
              <div>
                <p className="text-3xl text-foreground font-bold">
                  {alerts.filter((a) => a.severity === "critical" || a.severity === "high").length}
                </p>
                <p className="text-sm text-muted-foreground">{t("alerts.highPriority")}</p>
              </div>
            </div>
          </div>
        </div>

        {activeAlerts.length > 0 && (
          <div className="mb-6">
            <h2 className="text-xl text-foreground font-semibold mb-4">{t("alerts.activeAlerts")}</h2>
            <div className="space-y-4">
              {activeAlerts.map((alert) => {
                const Icon = getIcon(alert.type);
                const title = alert.title.includes(".") ? t(alert.title) : alert.title;
                const desc = alert.description.includes(".") ? t(alert.description) : alert.description;
                return (
                  <div
                    key={alert.id}
                    className={`p-5 rounded-xl border-2 bg-gradient-to-br ${getSeverityColor(
                      alert.severity
                    )} shadow-sm hover:shadow-md transition-all`}
                  >
                    <div className="flex items-start gap-4">
                      <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                        alert.severity === "critical" ? "bg-destructive/20" :
                        alert.severity === "high" ? "bg-warning/20" : "bg-primary/20"
                      }`}>
                        <Icon className={`w-7 h-7 ${
                          alert.severity === "critical" ? "text-destructive" :
                          alert.severity === "high" ? "text-warning" : "text-primary"
                        }`} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <h3 className="text-foreground font-semibold text-lg mb-1">{title}</h3>
                            <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                          </div>
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                            {alert.createdAt ? new Date(alert.createdAt).toLocaleDateString() : ""}
                          </span>
                        </div>
                        <div className="flex gap-2 mt-4">
                          <button
                            onClick={() => handleResolve(alert.id)}
                            disabled={resolving === alert.id}
                            className="px-4 py-2 bg-card hover:bg-muted rounded-lg text-sm transition-colors font-medium border border-border disabled:opacity-50"
                          >
                            {resolving === alert.id ? "..." : t("alerts.markAsResolved")}
                          </button>
                          <button onClick={() => setDetailAlert(alert)} className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-sm transition-colors font-medium">
                            {t("alerts.viewDetails")}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {resolvedAlerts.length > 0 && (
          <div className="mb-6">
            <h2 className="text-xl text-foreground font-semibold mb-4">{t("alerts.resolvedAlerts")}</h2>
            <div className="space-y-3">
              {resolvedAlerts.map((alert) => {
                const Icon = getIcon(alert.type);
                const title = alert.title.includes(".") ? t(alert.title) : alert.title;
                const desc = alert.description.includes(".") ? t(alert.description) : alert.description;
                return (
                  <div
                    key={alert.id}
                    className="p-4 bg-card rounded-xl border border-border shadow-sm opacity-75 hover:opacity-100 transition-opacity"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-muted rounded-xl flex items-center justify-center">
                        <Icon className="w-6 h-6 text-muted-foreground" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="text-foreground font-medium line-through">{title}</h3>
                              <CheckCircle className="w-4 h-4 text-success" />
                            </div>
                            <p className="text-sm text-muted-foreground">{desc}</p>
                          </div>
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                            {alert.createdAt ? new Date(alert.createdAt).toLocaleDateString() : ""}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {alerts.length === 0 && !loading && (
          <div className="bg-card p-12 rounded-xl border border-border shadow-sm text-center mb-6">
            <Bell className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-foreground font-medium text-lg mb-2">{t("common.noData")}</p>
          </div>
        )}

        <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
          <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
            <SettingsIcon className="w-5 h-5" />
            {t("alerts.notificationPreferences")}
          </h3>
          <div className="space-y-4">
            <label className="flex items-center justify-between cursor-pointer p-4 bg-muted rounded-xl hover:bg-muted/80 transition-colors">
              <div>
                <p className="text-foreground font-medium">{t("alerts.emailNotifications")}</p>
                <p className="text-sm text-muted-foreground">
                  {t("alerts.emailNotificationsDesc")}
                </p>
              </div>
              <input
                type="checkbox"
                defaultChecked
                className="w-5 h-5 text-primary rounded focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer p-4 bg-muted rounded-xl hover:bg-muted/80 transition-colors">
              <div>
                <p className="text-foreground font-medium">{t("alerts.pushNotifications")}</p>
                <p className="text-sm text-muted-foreground">
                  {t("alerts.pushNotificationsDesc")}
                </p>
              </div>
              <input
                type="checkbox"
                defaultChecked
                className="w-5 h-5 text-primary rounded focus:ring-2 focus:ring-primary"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer p-4 bg-muted rounded-xl hover:bg-muted/80 transition-colors">
              <div>
                <p className="text-foreground font-medium">{t("alerts.criticalAlertsOnly")}</p>
                <p className="text-sm text-muted-foreground">
                  {t("alerts.criticalAlertsOnlyDesc")}
                </p>
              </div>
              <input
                type="checkbox"
                className="w-5 h-5 text-primary rounded focus:ring-2 focus:ring-primary"
              />
            </label>
          </div>
        </div>
      </div>

      {detailAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setDetailAlert(null)}>
          <div className="bg-card p-6 rounded-xl border border-border shadow-lg max-w-lg w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                {detailAlert.type === "disease" ? <AlertTriangle className="w-6 h-6 text-destructive" /> :
                 detailAlert.type === "pest" ? <Bug className="w-6 h-6 text-warning" /> :
                 <Cloud className="w-6 h-6 text-primary" />}
                <h3 className="text-lg font-semibold text-foreground">{detailAlert.title}</h3>
              </div>
              <button onClick={() => setDetailAlert(null)} className="p-1 hover:bg-muted rounded-lg transition-colors">
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>
            <p className="text-muted-foreground mb-4 leading-relaxed">{detailAlert.description}</p>
            <div className="flex flex-wrap gap-2 mb-4">
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground capitalize">
                {detailAlert.type === "disease" ? "Maladie" : detailAlert.type === "pest" ? "Parasite" : "Météo"}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${
                detailAlert.severity === "critical" ? "bg-destructive/10 text-destructive" :
                detailAlert.severity === "high" ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"
              }`}>
                {detailAlert.severity}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${detailAlert.resolved ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>
                {detailAlert.resolved ? "Résolu" : "Non résolu"}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Créé le {new Date(detailAlert.createdAt).toLocaleDateString("fr-FR", {
                day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
              })}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
