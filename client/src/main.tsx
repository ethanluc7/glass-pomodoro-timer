import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SettingsProvider } from "./context/SettingsContext";
import { TasksProvider } from "./context/TasksContext";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SettingsProvider>
      <TasksProvider>
        <App />
      </TasksProvider>
    </SettingsProvider>
  </StrictMode>
);
