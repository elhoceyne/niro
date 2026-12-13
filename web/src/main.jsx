import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "@/Components/Resilience";
import "./index.css";
import { App } from "./App";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary variant="page" title="Niro encountered an error">
      <App />
    </ErrorBoundary>
  </StrictMode>
);
