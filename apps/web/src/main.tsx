import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";
import "./pro.css";
import "./faceitShell.css";
import "./panelVants.css";
import "./railVants.css";
import "./perfilJugador.css";
import "./panelValorant.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
