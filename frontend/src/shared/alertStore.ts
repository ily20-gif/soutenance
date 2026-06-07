import { io, Socket } from "socket.io-client";

export type AlertItem = {
  id: string;
  type: string;
  severity: string;
  title: string;
  description: string;
  resolved: boolean;
  createdAt: string;
};

let alerts: AlertItem[] = [];
const listeners: Set<(items: AlertItem[]) => void> = new Set();

let socket: Socket | null = null;
let wsConnected = false;
let wsAttempted = false;

function connect() {
  if (wsAttempted) return;
  wsAttempted = true;
  socket = io("http://localhost:3000", {
    transports: ["websocket", "polling"],
    reconnection: false,
    reconnectionAttempts: 0,
  });
  socket.on("connect", () => {
    wsConnected = true;
  });
  socket.on("alert:new", (alert: any) => {
    const item: AlertItem = {
      id: alert.id || `ws-${Date.now()}`,
      type: alert.type,
      severity: alert.severity,
      title: alert.title,
      description: alert.description,
      resolved: alert.resolved ?? false,
      createdAt: alert.createdAt || new Date().toISOString(),
    };
    const exists = alerts.some(
      (a) => a.title === item.title && a.description === item.description
    );
    if (!exists) {
      alerts = [item, ...alerts];
      listeners.forEach((fn) => fn([...alerts]));
    }
  });
  socket.on("disconnect", () => { wsConnected = false; });
  socket.on("connect_error", () => { wsConnected = false; });
}

export function addAlert(alert: Omit<AlertItem, "id" | "createdAt" | "resolved">) {
  const item: AlertItem = {
    ...alert,
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    resolved: false,
    createdAt: new Date().toISOString(),
  };
  alerts = [item, ...alerts];
  listeners.forEach((fn) => fn([...alerts]));

  if (!wsAttempted) connect();
  if (wsConnected && socket) {
    socket.emit("alert:create", {
      fieldId: "field-a",
      type: alert.type,
      severity: alert.severity,
      title: alert.title,
      description: alert.description,
    });
  }
}

export function resolveAlert(id: string) {
  alerts = alerts.map((a) => (a.id === id ? { ...a, resolved: true } : a));
  listeners.forEach((fn) => fn([...alerts]));
}

export function getAlerts(): AlertItem[] {
  return [...alerts];
}

export function subscribe(fn: (items: AlertItem[]) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
