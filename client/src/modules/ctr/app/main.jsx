import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { hubSettings } from "./services/api";
import "./index.css";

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
