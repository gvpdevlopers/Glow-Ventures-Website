import { Toaster } from "sonner";
import NetworkStatus from "../NetworkStatus";

/** Toasts, the offline notice and service-worker updates. Loaded after the page settles. */
export default function SiteServices() {
  return <>
    <Toaster position="top-right" richColors closeButton />
    <NetworkStatus deferRegistration />
  </>;
}
