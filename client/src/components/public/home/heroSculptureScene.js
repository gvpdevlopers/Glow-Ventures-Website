import {
  ACESFilmicToneMapping, Box3, BufferGeometry, CanvasTexture, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Scene, Vector3, WebGLRenderer, PMREMGenerator,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// Original lightweight geometry: an elliptical ribbon with a softly rounded rectangular
// cross-section. All three loops share this mesh; no model, texture or HDR download.
function createRibbonGeometry() {
  const segments = 192, sides = 16;
  const positions = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments * Math.PI * 2;
    const center = new Vector3(2.16 * Math.cos(t), .1 * Math.sin(t * 2), 1.42 * Math.sin(t));
    const tangent = new Vector3(-2.16 * Math.sin(t), .2 * Math.cos(t * 2), 1.42 * Math.cos(t)).normalize();
    const radial = new Vector3(Math.cos(t), 0, Math.sin(t)).normalize();
    const normal = new Vector3().crossVectors(tangent, radial).normalize();
    radial.crossVectors(normal, tangent).normalize();
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * Math.PI * 2;
      const width = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .28 * .34;
      const depth = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .6 * .048;
      const point = center.clone().addScaledVector(radial, width).addScaledVector(normal, depth);
      positions.push(point.x, point.y, point.z);
      if (i < segments && j < sides) {
        const k = i * (sides + 1) + j;
        indices.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

export async function mountHeroSculpture(host, { signal, onReady, onFailure }) {
  // Local-only still export avoids retaining the drawing buffer in normal use.
  const captureStill = window.location.hostname === "127.0.0.1" && new URLSearchParams(window.location.search).has("hero-capture");
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: captureStill });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0xf7f7f8, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.append(renderer.domElement);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, .1, 60);
  camera.position.set(5.1, 3.4, 9.6);
  camera.lookAt(0, -.1, 0);
  const group = new Group();
  const baseRotation = { x: .04, y: -.18, z: -.05 };
  group.rotation.set(baseRotation.x, baseRotation.y, baseRotation.z);
  scene.add(group);
  const pointer = { x: 0, y: 0 };
  const materials = [
    new MeshStandardMaterial({ color: 0xf3f3ef, metalness: .25, roughness: .35 }),
    new MeshStandardMaterial({ color: 0x334155, metalness: .58, roughness: .3 }),
    new MeshStandardMaterial({ color: 0xc3c8cf, metalness: .95, roughness: .26 }),
  ];
  let geometry, environment, ground, shadowTexture;
  let frame = 0, previous = 0, elapsed = 0;
  let disposed = false, visible = false, paused = false, ready = false;
  let resizeObserver, visibilityObserver;

  const render = () => { if (!disposed && ready) renderer.render(scene, camera); };
  const animate = time => {
    if (disposed || !visible || paused || document.hidden) return;
    frame = requestAnimationFrame(animate);
    if (time - previous < 33) return; // Keep the decorative scene at approximately 30fps.
    elapsed += Math.min((time - previous) / 1000, .06); previous = time;
    const rect = host.getBoundingClientRect();
    const scroll = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height, 1)));
    group.rotation.x += (baseRotation.x + pointer.y * .08 + scroll * .08 - group.rotation.x) * .045;
    group.rotation.y += (baseRotation.y + Math.sin(elapsed * .15) * .12 + pointer.x * .12 + scroll * .2 - group.rotation.y) * .045;
    group.position.y = Math.sin(elapsed * .55) * .035;
    render();
  };
  const restart = () => {
    cancelAnimationFrame(frame);
    previous = performance.now();
    if (!disposed && ready && visible && !paused && !document.hidden) frame = requestAnimationFrame(animate);
  };
  const move = event => {
    if (paused || event.pointerType !== "mouse") return;
    const rect = host.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) / rect.width - .5;
    pointer.y = (event.clientY - rect.top) / rect.height - .5;
  };
  const leave = () => { pointer.x = 0; pointer.y = 0; };
  const lost = event => { event.preventDefault(); dispose(); onFailure(); };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame); resizeObserver?.disconnect(); visibilityObserver?.disconnect();
    host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", leave);
    document.removeEventListener("visibilitychange", restart);
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    geometry?.dispose(); materials.forEach(material => material.dispose());
    ground?.geometry.dispose(); ground?.material.dispose(); shadowTexture?.dispose(); environment?.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
    renderer.domElement.remove(); host.dataset.ready = "false";
  };

  try {
    if (signal.aborted) throw new Error("Hero scene cancelled");
    geometry = createRibbonGeometry();
    const orientations = [[Math.PI / 2, 0, -.12], [0, 0, Math.PI / 2], [0, -.12, .08]];
    const positions = [[-.6, .35, -.1], [.7, .2, -.1], [0, -.6, .4]];
    materials.forEach((material, index) => {
      const ribbon = new Mesh(geometry, material);
      ribbon.rotation.set(...orientations[index]);
      ribbon.position.set(...positions[index]);
      group.add(ribbon);
    });
    const room = new RoomEnvironment();
    const pmrem = new PMREMGenerator(renderer);
    environment = pmrem.fromScene(room, .04); scene.environment = environment.texture;
    room.dispose(); pmrem.dispose();
    scene.add(new HemisphereLight(0xffffff, 0x8d939d, 1.7));
    const key = new DirectionalLight(0xffffff, 3.3);
    key.position.set(-3, 7, 5); scene.add(key);
    group.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(group);
    // A small procedural contact shadow avoids costly shadow maps and self-shadow artifacts
    // on the thin ribbon. There are no downloaded textures or HDR files.
    const shadowCanvas = document.createElement("canvas"); shadowCanvas.width = 128; shadowCanvas.height = 128;
    const context = shadowCanvas.getContext("2d");
    const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 64);
    gradient.addColorStop(0, "rgba(35,42,52,.22)"); gradient.addColorStop(.45, "rgba(35,42,52,.10)"); gradient.addColorStop(1, "rgba(35,42,52,0)");
    context.fillStyle = gradient; context.fillRect(0, 0, 128, 128);
    shadowTexture = new CanvasTexture(shadowCanvas);
    ground = new Mesh(new PlaneGeometry(6, 3), new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = bounds.min.y - .14; scene.add(ground);
    ready = true;
    resizeObserver = new ResizeObserver(() => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height || disposed) return;
      renderer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix();
      render(); host.dataset.ready = "true"; onReady();
    });
    resizeObserver.observe(host);
    visibilityObserver = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting; restart();
    });
    visibilityObserver.observe(host);
    host.addEventListener("pointermove", move, { passive: true });
    host.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", restart);
    renderer.domElement.addEventListener("webglcontextlost", lost);
    return {
      dispose,
      setPaused(value) { paused = value; leave(); restart(); },
    };
  } catch (error) {
    dispose(); throw error;
  }
}
