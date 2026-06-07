import { useState, useEffect } from "react";
import { Map, MapPin, Thermometer, Droplets, Sun, Wind, Sprout, Navigation } from "lucide-react";
import { useTranslation } from "react-i18next";

type ZoneTelemetry = {
  temperature: number;
  humidity: number;
  ndvi: number;
  status: "Healthy" | "Warning" | "Critical";
};

const CROP_TYPES: Record<string, string> = {
  "A-1": "Tomate",
  "A-2": "Blé",
  "B-1": "Maïs",
  "B-2": "Raisin",
};

const ZONES = ["A-1", "A-2", "B-1", "B-2"];

const DEFAULT_TELEMETRY: Record<string, ZoneTelemetry> = {
  "A-1": { temperature: 26, humidity: 62, ndvi: 0.72, status: "Healthy" },
  "A-2": { temperature: 28, humidity: 75, ndvi: 0.38, status: "Critical" },
  "B-1": { temperature: 24, humidity: 68, ndvi: 0.55, status: "Warning" },
  "B-2": { temperature: 27, humidity: 58, ndvi: 0.68, status: "Healthy" },
};

function generateTick(prev: ZoneTelemetry): ZoneTelemetry {
  const temp = +(prev.temperature + (Math.random() - 0.5) * 1.2).toFixed(1);
  const hum = Math.max(30, Math.min(95, +(prev.humidity + (Math.random() - 0.5) * 3).toFixed(0)));
  const ndvi = Math.max(0.1, Math.min(0.95, +(prev.ndvi + (Math.random() - 0.5) * 0.06).toFixed(3)));
  let status: ZoneTelemetry["status"];
  if (ndvi < 0.4 || hum > 80) status = "Critical";
  else if (ndvi < 0.6 || hum > 70) status = "Warning";
  else status = "Healthy";
  return { temperature: temp, humidity: hum, ndvi, status };
}

const STATUS_COLORS: Record<string, string> = {
  Healthy: { bg: "bg-success/10", border: "border-success/30", text: "text-success", badge: "bg-success text-white", light: "bg-success/5" },
  Warning: { bg: "bg-warning/10", border: "border-warning/30", text: "text-warning", badge: "bg-warning text-white", light: "bg-warning/5" },
  Critical: { bg: "bg-destructive/10", border: "border-destructive/30", text: "text-destructive", badge: "bg-destructive text-white", light: "bg-destructive/5" },
};

export function FieldMap() {
  const { t } = useTranslation();
  const [zoneData, setZoneData] = useState<Record<string, ZoneTelemetry>>(DEFAULT_TELEMETRY);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [droneZone, setDroneZone] = useState("A-1");

  useEffect(() => {
    const telemetryInterval = setInterval(() => {
      setZoneData((prev) => {
        const next: Record<string, ZoneTelemetry> = {};
        for (const name of ZONES) next[name] = generateTick(prev[name]);
        return next;
      });
    }, 3000);
    const droneInterval = setInterval(() => {
      setDroneZone((prev) => ZONES[(ZONES.indexOf(prev) + 1) % ZONES.length]);
    }, 5000);
    return () => { clearInterval(telemetryInterval); clearInterval(droneInterval); };
  }, []);

  const selected = ZONES.includes(selectedZone ?? "") ? selectedZone : null;
  const selData = selected ? zoneData[selected] : null;

  return (
    <div className="p-4 lg:p-8 bg-background min-h-screen">
      <div className="max-w-[1800px] mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl text-foreground font-semibold mb-2 flex items-center gap-3">
            <Map className="w-8 h-8 text-primary" />
            {t("fieldMap.title")}
          </h1>
          <p className="text-muted-foreground">{t("fieldMap.subtitle")}</p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          <div className="xl:col-span-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ZONES.map((name) => {
                const data = zoneData[name];
                const colors = STATUS_COLORS[data?.status ?? "Healthy"];
                const isActive = droneZone === name;
                return (
                  <div
                    key={name}
                    onClick={() => setSelectedZone(name)}
                    className={`relative bg-card rounded-xl border-2 overflow-hidden cursor-pointer transition-all hover:shadow-lg ${
                      colors.border
                    } ${selected === name ? "ring-4 ring-primary shadow-xl" : ""}`}
                  >
                    <div className={`p-5 ${colors.light}`}>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors.bg}`}>
                            <Sprout className={`w-5 h-5 ${colors.text}`} />
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-foreground">{name}</h3>
                            <p className="text-xs text-muted-foreground">{CROP_TYPES[name]}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isActive && (
                            <span className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold bg-primary/15 text-primary animate-pulse">
                              <Navigation className="w-3 h-3" /> Drone
                            </span>
                          )}
                          {data && (
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${colors.badge}`}>
                              {data.status}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><Thermometer className="w-3.5 h-3.5" /> {data?.temperature ?? "—"}°C</span>
                        <span className="flex items-center gap-1"><Droplets className="w-3.5 h-3.5" /> {data?.humidity ?? "—"}%</span>
                        <span className="flex items-center gap-1"><Sun className="w-3.5 h-3.5" /> NDVI {data?.ndvi.toFixed(2) ?? "—"}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("fieldMap.totalZones")}</p>
                <p className="text-2xl font-semibold text-foreground">{ZONES.length}</p>
              </div>
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("common.healthy")}</p>
                <p className="text-2xl font-semibold text-success">
                  {Object.values(zoneData).filter((d) => d.status === "Healthy").length}
                </p>
              </div>
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("common.warning")}</p>
                <p className="text-2xl font-semibold text-warning">
                  {Object.values(zoneData).filter((d) => d.status === "Warning").length}
                </p>
              </div>
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("common.critical")}</p>
                <p className="text-2xl font-semibold text-destructive">
                  {Object.values(zoneData).filter((d) => d.status === "Critical").length}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {selected && selData ? (
              <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
                <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5" />
                  {t("fieldMap.zoneDetails")} — {selected}
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                    <Sprout className="w-5 h-5 text-primary" />
                    <div>
                      <p className="text-sm text-muted-foreground">{t("fieldMap.cropType")}</p>
                      <p className="font-medium text-foreground">{CROP_TYPES[selected]}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                    <div className={`w-3 h-3 rounded-full ${STATUS_COLORS[selData.status].bg} ${STATUS_COLORS[selData.status].border} border-2`} />
                    <div>
                      <p className="text-sm text-muted-foreground">{t("common.status")}</p>
                      <p className={`font-medium capitalize ${STATUS_COLORS[selData.status].text}`}>{selData.status}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                    <Navigation className={`w-5 h-5 ${droneZone === selected ? "text-primary animate-pulse" : "text-muted-foreground"}`} />
                    <div>
                      <p className="text-sm text-muted-foreground">Drone</p>
                      <p className="font-medium text-foreground">{droneZone === selected ? "Actif sur cette zone" : `Sur ${droneZone}`}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-muted rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">{t("fieldMap.temperature")}</p>
                      <p className="text-lg font-semibold text-foreground">{selData.temperature}°C</p>
                    </div>
                    <div className="p-3 bg-muted rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">{t("fieldMap.humidity")}</p>
                      <p className="text-lg font-semibold text-foreground">{selData.humidity}%</p>
                    </div>
                    <div className="p-3 bg-muted rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">NDVI</p>
                      <p className="text-lg font-semibold text-foreground">{selData.ndvi.toFixed(3)}</p>
                    </div>
                    <div className="p-3 bg-muted rounded-lg">
                      <p className="text-xs text-muted-foreground mb-1">{t("fieldMap.healthScore")}</p>
                      <p className="text-lg font-semibold text-foreground">{Math.round(selData.ndvi * 100)}%</p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
                <div className="text-center py-8">
                  <MapPin className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground">{t("fieldMap.clickZoneToView")}</p>
                </div>
              </div>
            )}

            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
                <Wind className="w-5 h-5 text-primary" />
                {t("fieldMap.quickActions")}
              </h3>
              <div className="space-y-2">
                <button onClick={() => window.print()} className="w-full py-2 px-4 bg-muted hover:bg-muted/80 rounded-lg text-sm transition-colors text-left">
                  {t("fieldMap.generateReport")}
                </button>
                <button onClick={() => window.open(`/live-monitoring?zone=${selectedZone || "A-1"}`, "_blank")} className="w-full py-2 px-4 bg-muted hover:bg-muted/80 rounded-lg text-sm transition-colors text-left">
                  {t("fieldMap.viewInMonitoring")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
