import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { LiveMonitoring } from "./pages/LiveMonitoring";
import { FieldMap } from "./pages/FieldMap";
import { Upload } from "./pages/Upload";
import { Result } from "./pages/Result";
import { DataPrediction } from "./pages/DataPrediction";
import { Alerts } from "./pages/Alerts";
import { History } from "./pages/History";
import { Inspections } from "./pages/Inspections";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: Dashboard },
      { path: "live-monitoring", Component: LiveMonitoring },
      { path: "map", Component: FieldMap },
      { path: "upload", Component: Upload },
      { path: "result", Component: Result },
      { path: "prediction", Component: DataPrediction },
      { path: "alerts", Component: Alerts },
      { path: "inspections", Component: Inspections },
      { path: "history", Component: History },
    ],
  },
]);
