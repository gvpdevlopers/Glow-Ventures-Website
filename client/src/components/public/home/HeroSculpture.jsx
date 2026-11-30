import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const getReducedMotion = () => window.matchMedia(reducedMotionQuery).matches;
const subscribeReducedMotion = (listener) => {
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};

const HeroSculpture = () => {
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const reduceMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => true);
  const [staticDevice, setStaticDevice] = useState(() => window.matchMedia("(max-width: 767px), (pointer: coarse)").matches);
  const [hasScene, setHasScene] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px), (pointer: coarse)");
    const update = () => setStaticDevice(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const connection = navigator.connection;
    if (reduceMotion || staticDevice || connection?.saveData) return;
    const abort = new AbortController();
    let idleId;
    let timer;
    let scene;
    const load = async () => {
      try {
        const { mountHeroSculpture } = await import("./heroSculptureScene");
        if (abort.signal.aborted) return;
        scene = await mountHeroSculpture(host, {
          signal: abort.signal,
          onReady: () => { if (!abort.signal.aborted) setHasScene(true); },
          onFailure: () => { if (!abort.signal.aborted) setHasScene(false); },
        });
        if (abort.signal.aborted) { scene.dispose(); return; }
        sceneRef.current = scene;
        scene.setPaused(pausedRef.current);
      } catch {
        if (!abort.signal.aborted) setHasScene(false);
        // The rendered image stays visible for blocked WebGL or failed scene imports.
      }
    };
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if ("requestIdleCallback" in window) idleId = window.requestIdleCallback(load, { timeout: 1200 });
      else timer = window.setTimeout(load, 200);
    }, { rootMargin: "100px" });
    observer.observe(host);
    return () => {
      abort.abort(); observer.disconnect();
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      window.clearTimeout(timer);
      scene?.dispose(); sceneRef.current = null;
    };
  }, [reduceMotion, staticDevice]);

  useEffect(() => { pausedRef.current = paused; sceneRef.current?.setPaused(paused); }, [paused, hasScene]);

  return (
    <figure className="gv-hero-art" aria-label="A sculptural ribbon connecting three surfaces in silver, white and slate">
      <div className="gv-sculpture-stage">
        <div ref={hostRef} className="gv-sculpture-host" data-ready="false">
          <img className="gv-sculpture-fallback" src="/hero/ribbon-sculpture.webp" width="1200" height="1080" alt="" fetchPriority="high" decoding="async" />
        </div>
        <div className="gv-art-label gv-art-label-one" aria-hidden="true"><span>01</span>Strategy<i /></div>
        <div className="gv-art-label gv-art-label-two" aria-hidden="true"><span>02</span>Progress<i /></div>
        <div className="gv-art-label gv-art-label-three" aria-hidden="true"><span>03</span>Growth<i /></div>
      </div>
      <figcaption className="gv-art-caption">
        <span className="gv-art-original" aria-hidden="true">Different disciplines. One direction.</span>
        {hasScene && !reduceMotion && !staticDevice && <button type="button" className="gv-art-motion" aria-label={paused ? "Resume sculpture animation" : "Pause sculpture animation"} aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}<span>{paused ? "Play motion" : "Pause motion"}</span></button>}
      </figcaption>
    </figure>
  );
};

export default HeroSculpture;
