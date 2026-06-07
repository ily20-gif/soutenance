import { useState, useEffect } from "react";
import { Map, MapPin, Navigation, Layers, AlertTriangle, CheckCircle, XCircle, Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

type ZoneData = {
  id: string;
  name: string;
  fieldId: string;
  healthStatus: string | null;
};

type DroneTrame = {
  timestamp: string;
  zone: string;
  battery_pct: number;
  altitude_m: number;
  temperature_c: number;
  humidity_pct: number;
  wind_kmh: number;
  speed_kmh: number;
  ndvi: number;
  zone_status: string;
  detection: { label: string; type: string; confidence: number } | null;
};

type GridZone = {
  id: string;
  name: string;
  x: number;
  y: number;
};

function zoneToGridPosition(name: string): { x: number; y: number } {
  const match = name.match(/[A-Z]/);
  const numMatch = name.match(/\d+/);
  if (!match || !numMatch) return { x: 45, y: 28 };
  const row = match[0].toUpperCase().charCodeAt(0) - 65;
  const col = parseInt(numMatch[0]) - 1;
  return { x: 10 + col * 25, y: 10 + row * 25 };
}

function buildGridZones(zones: ZoneData[]): GridZone[] {
  return zones.map((z) => {
    const pos = zoneToGridPosition(z.name);
    return { id: z.id, name: z.name, x: pos.x, y: pos.y };
  });
}

function estimateDronePosition(zoneName: string, zones: GridZone[]) {
  const zone = zones.find((z) => z.name === zoneName);
  if (zone) return { x: zone.x + 5, y: zone.y + 5 };
  return { x: 45, y: 28 };
}

export function FieldMap() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [dronePos, setDronePos] = useState({ x: 45, y: 28 });
  const [droneTrame, setDroneTrame] = useState<DroneTrame | null>(null);
  const [zoneHealth, setZoneHealth] = useState<Record<string, number>>({});
  const [zoneStatus, setZoneStatus] = useState<Record<string, string>>({});
  const [zoneDetections, setZoneDetections] = useState<Record<string, number>>({});
  const [zones, setZones] = useState<ZoneData[]>([]);
  const [gridZones, setGridZones] = useState<GridZone[]>([]);

  useEffect(() => {
    fetch("http://localhost:3000/api/zones")
      .then(r => r.json())
      .then((data: ZoneData[]) => {
        if (Array.isArray(data)) {
          setZones(data);
          setGridZones(buildGridZones(data));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (zones.length === 0) return;
    const fetchLatest = () => {
      fetch("http://localhost:3000/api/telemetry/latest")
        .then(r => r.json())
        .then((data: DroneTrame) => {
          if (!data || !data.zone) return;
          setDroneTrame(data);
          const gz = gridZones.length > 0 ? gridZones : buildGridZones(zones);
          setDronePos(estimateDronePosition(data.zone, gz));
          setZoneHealth(prev => ({ ...prev, [data.zone]: Math.round(data.ndvi * 100) }));
          setZoneStatus(prev => ({ ...prev, [data.zone]: data.zone_status.toLowerCase() }));
        })
        .catch(() => {});
    };
    fetchLatest();
    const interval = setInterval(fetchLatest, 3000);
    return () => clearInterval(interval);
  }, [zones]);

  const getZoneColor = (zName: string) => {
    const status = zoneStatus[zName];
    switch (status) {
      case "critical": return "bg-destructive/60 border-destructive hover:bg-destructive/70";
      case "risk": return "bg-warning/60 border-warning hover:bg-warning/70";
      default: return "bg-success/60 border-success hover:bg-success/70";
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case "critical": return <XCircle className="w-4 h-4" />;
      case "risk": return <AlertTriangle className="w-4 h-4" />;
      case "good": return <CheckCircle className="w-4 h-4" />;
      default: return <Info className="w-4 h-4" />;
    }
  };

  const selectedGridZone = gridZones.find((z) => z.id === selectedZone);
  const healthPct = selectedGridZone ? (zoneHealth[selectedGridZone.name] ?? 0) : 0;
  const zoneStat = selectedGridZone ? (zoneStatus[selectedGridZone.name] ?? "good") : "good";
  const healthyCount = gridZones.filter((z) => (zoneStatus[z.name] ?? "") === "" || (zoneStatus[z.name] ?? "good") === "good").length;
  const warningCount = gridZones.filter((z) => zoneStatus[z.name] === "risk").length;
  const criticalCount = gridZones.filter((z) => zoneStatus[z.name] === "critical").length;

  const currentZoneData = zones.find((z) => {
    const zoneName = z.name;
    const trameZone = droneTrame?.zone ?? "";
    return zoneName.includes(trameZone) || trameZone.includes(zoneName);
  });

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
            <div className="bg-card p-6 rounded-xl border border-border shadow-lg">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-foreground font-semibold flex items-center gap-2">
                  <Layers className="w-5 h-5" />
                  {t("fieldMap.fieldOverview")}
                </h3>
                <div className="flex items-center gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-success rounded" />
                    <span className="text-muted-foreground">{t("common.good")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-warning rounded" />
                    <span className="text-muted-foreground">{t("common.warning")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-destructive rounded" />
                    <span className="text-muted-foreground">{t("common.critical")}</span>
                  </div>
                </div>
              </div>

              <div className="aspect-square lg:aspect-video bg-gradient-to-br from-green-50 to-green-100 rounded-lg relative border-2 border-border overflow-hidden">
                <div className="absolute inset-0 grid grid-cols-12 grid-rows-12 opacity-10">
                  {[...Array(144)].map((_, i) => (
                    <div key={i} className="border border-gray-400" />
                  ))}
                </div>

                {gridZones.map((zone) => {
                  const zStatus = zoneStatus[zone.name] ?? "good";
                  return (
                    <button
                      key={zone.id}
                      onClick={() => setSelectedZone(zone.id)}
                      className={`absolute w-20 h-20 lg:w-24 lg:h-24 rounded-lg border-2 transition-all transform hover:scale-105 ${getZoneColor(zone.name)} ${selectedZone === zone.id ? "ring-4 ring-primary scale-105 shadow-xl" : ""}`}
                      style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
                    >
                      <div className="text-white text-center">
                        <p className="text-xs font-medium">{zone.name}</p>
                        <p className="text-lg font-bold">
                          {zoneHealth[zone.name] ?? (zStatus === "critical" ? 35 : zStatus === "risk" ? 65 : 0)}%
                        </p>
                      </div>
                    </button>
                  );
                })}

                {dronePos && (
                  <div
                    className="absolute w-8 h-8 bg-primary rounded-full border-2 border-white shadow-lg flex items-center justify-center transition-all duration-1000"
                    style={{ left: `${dronePos.x}%`, top: `${dronePos.y}%`, transform: "translate(-50%, -50%)" }}
                  >
                    <Navigation className="w-4 h-4 text-white" />
                  </div>
                )}

                <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm p-3 rounded-lg shadow-md">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground mb-1">{t("fieldMap.compass")}</p>
                    <div className="w-8 h-8 border-2 border-primary rounded-full flex items-center justify-center">
                      <div className="w-1 h-3 bg-primary" />
                    </div>
                  </div>
                </div>

                <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-sm px-3 py-2 rounded-lg shadow-md">
                  <p className="text-xs text-muted-foreground">{t("fieldMap.scale")}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("fieldMap.totalZones")}</p>
                <p className="text-2xl font-semibold text-foreground">{gridZones.length}</p>
              </div>
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("common.healthy")}</p>
                <p className="text-2xl font-semibold text-success">{healthyCount}</p>
              </div>
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("common.warning")}</p>
                <p className="text-2xl font-semibold text-warning">{warningCount}</p>
              </div>
              <div className="bg-card p-4 rounded-xl border border-border shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">{t("common.critical")}</p>
                <p className="text-2xl font-semibold text-destructive">{criticalCount}</p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {selectedGridZone ? (
              <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
                <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5" />
                  {t("fieldMap.zoneDetails")}
                </h3>
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">{t("fieldMap.zoneId")}</p>
                    <p className="text-lg font-medium text-foreground">{selectedGridZone.name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">{t("fieldMap.healthScore")}</p>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                        <div className={`h-full transition-all ${healthPct > 80 ? "bg-success" : healthPct > 60 ? "bg-warning" : "bg-destructive"}`} style={{ width: `${healthPct}%` }} />
                      </div>
                      <span className="text-lg font-semibold text-foreground">{healthPct}%</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                    {getStatusIcon(zoneStat)}
                    <div>
                      <p className="text-sm text-muted-foreground">{t("common.status")}</p>
                      <p className="font-medium text-foreground capitalize">{zoneStat}</p>
                    </div>
                  </div>
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-sm text-muted-foreground mb-1">{t("fieldMap.activeDetections")}</p>
                    <p className="text-2xl font-semibold text-foreground">{zoneDetections[selectedGridZone.name] ?? 0}</p>
                  </div>
                  <button className="w-full py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors">
                    {t("fieldMap.viewDetailedReport")}
                  </button>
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
                <Navigation className="w-5 h-5 text-primary" />
                {t("fieldMap.droneLocation")}
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("common.status")}</span>
                  <span className="text-sm font-medium text-primary">{t("common.active")}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("fieldMap.currentZone")}</span>
                  <span className="text-sm font-medium text-foreground">{droneTrame?.zone ?? "—"}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">{t("fieldMap.altitude")}</span>
                  <span className="text-sm font-medium text-foreground">{droneTrame?.altitude_m ?? "—"}m</span>
                </div>
              </div>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border shadow-sm">
              <h3 className="text-foreground font-semibold mb-4">{t("fieldMap.quickActions")}</h3>
              <div className="space-y-2">
                <button className="w-full py-2 px-4 bg-muted hover:bg-muted/80 rounded-lg text-sm transition-colors text-left">
                  {t("fieldMap.exportMapData")}
                </button>
                <button onClick={() => window.print()} className="w-full py-2 px-4 bg-muted hover:bg-muted/80 rounded-lg text-sm transition-colors text-left">
                  {t("fieldMap.generateReport")}
                </button>
                <button onClick={() => navigate("/inspections")} className="w-full py-2 px-4 bg-muted hover:bg-muted/80 rounded-lg text-sm transition-colors text-left">
                  {t("fieldMap.scheduleInspection")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
