import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import Dashboard from './pages/dashboard';
import { ServiceManagement } from './components/app/service-management';
import { TeamActivity } from './components/app/team-activity';
import { TeamRoles } from './components/app/team-roles';
import { hubSettings } from './lib/api';
import { useTheme } from './lib/theme';
import './styles.css';
import '../../theme/frame-skeleton.css';
import { forwardHubShortcut, reportFrameModals } from '../../theme/frameShortcut';

forwardHubShortcut();
reportFrameModals();

// SMM Support's screens, run in a frame by /m/support in Glow Hub. The hub's
// sidebar picks the page by changing the frame's #hash.
// Each screen fades in when the hub sidebar moves to it, as Glow Hub's pages do.
function Screens() {
  const { pathname } = useLocation();
  return <div key={pathname} className="relay-enter"><Routes>
    <Route path="/" element={<Dashboard />} />
    <Route path="/services" element={<ServiceManagement />} />
    <Route path="/activity" element={<TeamActivity />} />
    <Route path="/team" element={<TeamRoles />} />
    <Route path="*" element={<Dashboard />} />
  </Routes></div>;
}

// Tells Glow Hub which screen is showing, so its address and tabs follow a move made inside the
// frame (a redirect, for example). See ../SupportModule.jsx.
function ReportPath() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.parent !== window) window.parent.postMessage({ type: 'glow:support-path', path: pathname }, window.location.origin);
  }, [pathname]);
  return null;
}

function ThemedToaster() { const theme = useTheme((state) => state.theme); return <Toaster theme={theme} position="top-right" richColors closeButton />; }

if (!hubSettings()) {
  location.replace('/m/support');
} else {
  createRoot(document.getElementById('root')!).render(<React.StrictMode><HashRouter><ReportPath /><Screens /><ThemedToaster /></HashRouter></React.StrictMode>);
}
