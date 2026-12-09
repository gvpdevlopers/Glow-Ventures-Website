import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { registerSW } from "virtual:pwa-register";

import { useOnlineStatus } from "../hooks/useOnlineStatus";

const NetworkStatus = ({ deferRegistration = false }) => {
  const isOnline = useOnlineStatus();
  const wasOnline = useRef(isOnline);

  useEffect(() => {
    if (isOnline && !wasOnline.current) {
      toast.success("You're back online.", { duration: 3500 });
    }

    wasOnline.current = isOnline;
  }, [isOnline]);

  useEffect(() => {
    let updateServiceWorker = () => Promise.resolve();

    const register = () => {
      updateServiceWorker = registerSW({
        immediate: true,
        onNeedRefresh() {
          toast("A new version of Glow Ventures is ready.", {
            duration: 10000,
            action: {
              label: "Update",
              onClick: () => {
                void updateServiceWorker(true);
              },
            },
          });
        },
      });
    };
    if (!deferRegistration) { register(); return; }
    // Public-page installation/precache starts after the critical render settles.
    let timer = 0, idle = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (window.requestIdleCallback) idle = window.requestIdleCallback(register, { timeout: 3000 });
        else register();
      }, 5000);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [deferRegistration]);

  if (isOnline) {
    return null;
  }

  return (
    <div
      className="fixed left-1/2 top-3 z-[130] w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 rounded-xl border border-zinc-300 bg-white/95 px-4 py-3 text-center text-sm text-zinc-700 shadow-lg backdrop-blur"
      role="status"
      aria-live="polite"
    >
      You're offline. Some features require an internet connection.
    </div>
  );
};

export default NetworkStatus;
