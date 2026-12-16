// Visualizador do elenco: um modelo por vez num pedestal, girando devagar; arrastar gira à mão.
// Só começa quando a seção chega perto da tela e para de desenhar fora dela.
import * as THREE from "three";
import { instance, clip, reducedMotion, coarse } from "./three-kit.js";

export function createViewer(canvas, onLoading) {
  const still = reducedMotion();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse() ? 1.25 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0x8088d0, 0x3a2a40, 1.1));
  const key = new THREE.SpotLight(0xffc890, 45, 16, 0.85, 0.7, 1.3);
  key.position.set(2.5, 5, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x5ff3ff, 1.1);
  rim.position.set(-3, 2.5, -3);
  scene.add(rim);

  // pedestal: carretel de cabo elétrico
  const base = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 48), new THREE.MeshToonMaterial({ color: 0x8a5a36 }));
  top.position.y = -0.06;
  top.receiveShadow = true;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.4, 32), new THREE.MeshToonMaterial({ color: 0x2a2f3c }));
  core.position.y = -0.32;
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffd84a }));
  rim2.rotation.x = Math.PI / 2;
  rim2.position.y = 0.0;
  base.add(top, core, rim2);
  scene.add(base);

  const turntable = new THREE.Group();
  scene.add(turntable);
  let current = null, mixer = null, token = 0;
  let spin = 0, drag = null, vel = 0.35;

  async function show(item) {
    const my = ++token;
    onLoading(true);
    const { root, animations } = await instance(item.model);
    if (my !== token) return;
    onLoading(false);
    if (current) turntable.remove(current);
    mixer = null;
    // enquadra pelo tamanho do modelo. Os modelos do jogo já vêm centrados na origem (pés no chão);
    // personagens escalam pela altura (a caixa inclui ferramentas e braços estendidos).
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const s = (item.scale || 1) * (item.anim ? 1.55 / size.y : 1.45 / Math.max(size.x, size.y, size.z));
    root.scale.setScalar(s);
    const box2 = new THREE.Box3().setFromObject(root);
    root.position.y -= box2.min.y;
    if (!item.anim) {
      root.position.x -= (box2.min.x + box2.max.x) / 2;
      root.position.z -= (box2.min.z + box2.max.z) / 2;
    }
    current = root;
    turntable.add(root);
    const h = box2.max.y - box2.min.y;
    camera.position.set(0, 1.3 + h * 0.35, 6.2);
    camera.lookAt(0, h * 0.42, 0);
    key.target.position.set(0, h * 0.4, 0);
    if (item.anim) {
      mixer = new THREE.AnimationMixer(root);
      const once = clip(animations, item.anim);
      const loop = item.loopAnim ? clip(animations, item.loopAnim) : null;
      if (once && loop) {
        // comemora uma vez e fica parado respirando
        const a = mixer.clipAction(once);
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        a.play();
        mixer.addEventListener("finished", () => { a.fadeOut(0.3); mixer.clipAction(loop).reset().fadeIn(0.3).play(); });
      } else if (once) mixer.clipAction(once).play();
    }
    // pop
    root.scale.multiplyScalar(0.85);
    pop = { t: 0, s };
    if (still) render();
  }
  let pop = null;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // no celular o cartão de texto cobre a parte de baixo: sobe o modelo
    camera.setViewOffset(w, h, w >= 700 ? -w * 0.1 : 0, w < 700 ? h * 0.2 : 0, w, h);
    camera.updateProjectionMatrix();
    if (still) render();
  }
  new ResizeObserver(resize).observe(canvas);

  canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, v: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.v = dx * 0.012;
    spin += drag.v;
    if (still) { turntable.rotation.y = spin; render(); }
  });
  const end = () => { if (drag) { vel = Math.max(-4, Math.min(4, drag.v * 30)) || 0.35; drag = null; } };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  const clock = new THREE.Clock();
  let running = false, visible = false, raf = 0;
  function render() { renderer.render(scene, camera); }
  function tick() {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    if (!drag) {
      vel += (0.35 * Math.sign(vel || 1) - vel) * Math.min(1, dt * 1.5);
      spin += vel * dt;
    }
    turntable.rotation.y = spin;
    mixer?.update(dt);
    if (pop && current) {
      pop.t += dt;
      const k = Math.min(1, pop.t / 0.3);
      current.scale.setScalar(pop.s * (0.85 + 0.15 * (1 - Math.pow(1 - k, 3))));
      if (k >= 1) pop = null;
    }
    render();
  }
  function update() {
    const want = visible && !document.hidden && !still;
    if (want && !running) { running = true; clock.getDelta(); raf = requestAnimationFrame(tick); }
    if (!want && running) { running = false; cancelAnimationFrame(raf); }
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(canvas);
  document.addEventListener("visibilitychange", update);
  resize();
  return { show };
}
