import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { hubSettings } from "./services/api";
import "../../../styles/ui-scale.css";
import "../../../styles/hub-tokens.css";
import "./index.css";
import "./ui.css";
import "./redesign.css";
import "../../../theme/frame-skeleton.css";
import { followHubTheme } from "../../../theme/frameTheme";
import { forwardHubShortcut, reportFrameModals } from "../../../theme/frameShortcut";

// Light or dark comes from the hub's own theme setting.
followHubTheme();
forwardHubShortcut();
reportFrameModals();

// CTR Monitor's screens, run in a frame by /m/ctr in Glow Hub. The hub's
// sidebar picks the screen by changing the frame's #hash.
if (!hubSettings()) {
  location.replace("/m/ctr");
} else {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </React.StrictMode>
  );
}
