import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={window.location.pathname.startsWith("/app/") ? "/app" : "/"}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
