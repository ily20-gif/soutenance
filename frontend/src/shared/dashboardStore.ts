export type DashboardStats = {
  totalPredictions: number;
  activeAlerts: number;
  resolvedAlerts: number;
  totalFields: number;
  totalZones: number;
  activeMissions: number;
  scheduledInspections: number;
  completedInspections: number;
  pestRiskLevel: number;
  overallHealthScore: number | null;
  latestTelemetry: { temperatureC: number; humidityPct: number; ndvi: number } | null;
  diseaseCounts: { name: string; count: number }[];
  fieldHealthData: { name: string; value: number }[];
};

export type RecentDetection = {
  disease: string;
  fieldId: string;
  confidence: number;
  createdAt: string;
  severity: string;
};

const INIT_STATS: DashboardStats = {
  totalPredictions: 0,
  activeAlerts: 0,
  resolvedAlerts: 2,
  totalFields: 3,
  totalZones: 8,
  activeMissions: 1,
  scheduledInspections: 4,
  completedInspections: 7,
  pestRiskLevel: 35,
  overallHealthScore: 72,
  latestTelemetry: null,
  diseaseCounts: [
    { name: "Mildiou", count: 3 },
    { name: "Oïdium", count: 2 },
    { name: "Rouille", count: 1 },
    { name: "Alternaria", count: 1 },
  ],
  fieldHealthData: [
    { name: "Healthy", value: 60 },
    { name: "Warning", value: 25 },
    { name: "Critical", value: 15 },
  ],
};

let stats: DashboardStats | null = null;
let detections: RecentDetection[] = [];
const listeners: Set<() => void> = new Set();

export function setBackendStats(data: DashboardStats | null) {
  if (data) {
    stats = { ...data };
  } else if (!stats) {
    stats = { ...INIT_STATS };
  }
  listeners.forEach((fn) => fn());
}

export function addLocalDetection(detection: RecentDetection) {
  detections = [detection, ...detections].slice(0, 20);
  if (!stats) stats = { ...INIT_STATS };

  stats = {
    ...stats,
    activeAlerts: stats.activeAlerts + 1,
    totalPredictions: stats.totalPredictions + 1,
    diseaseCounts: stats.diseaseCounts.map((d) =>
      d.name === detection.disease ? { ...d, count: d.count + 1 } : d
    ),
    fieldHealthData: [
      { name: "Healthy", value: Math.max(0, stats.fieldHealthData[0]?.value ?? 60) },
      { name: "Warning", value: Math.max(0, stats.fieldHealthData[1]?.value ?? 25) },
      { name: "Critical", value: Math.max(0, (stats.fieldHealthData[2]?.value ?? 15) + 2) },
    ],
    overallHealthScore: Math.max(0, (stats.overallHealthScore ?? 72) - 1),
  };

  listeners.forEach((fn) => fn());
}

export function getStats() {
  return stats;
}

export function getDetections() {
  return detections;
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  fn();
  return () => listeners.delete(fn);
}
