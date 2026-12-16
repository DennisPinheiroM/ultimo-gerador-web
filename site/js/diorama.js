// Diorama do topo: a casa de Seu Arlindo à noite com os modelos do jogo. É um mini-jogo de verdade:
// o gerador solta faíscas (clique para juntar energia), dá para construir geradores e torretas na grade e atirar
// nos zumbis clicando neles. Para de desenhar quando sai da tela, quando a aba some ou quando a demo está ligada.
import * as THREE from "three";
import { instance, clip, glowTexture, reducedMotion, coarse } from "./three-kit.js";

const FACING = 0;                 // modelos do jogo olham para +Z
const COST = { generator: 50, turret: 100 };
const MAX = { generator: 5, turret: 6 };
const SPARK_VALUE = 25;
const HOUSE_HALF = 2.0;           // meia largura da casa (com a varanda) para bloquear construção
const TYPES = [
  { model: "zumbi_andarilho", hp: 3, speed: 0.75, w: 0.6 },
  { model: "zumbi_corredor", hp: 2, speed: 1.55, w: 0.25 },
  { model: "zumbi_brutamontes", hp: 7, speed: 0.55, w: 0.15, scale: 1.25 },
];

// diferença de ângulo em -PI..PI
const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

// aleatório com semente: o cenário sai sempre igual
function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

export async function startDiorama(canvas, ui) {
  const still = reducedMotion();
  const mobile = coarse() || window.innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1 : 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x1a1838);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a1838, 0.02);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  const camDir = new THREE.Vector3(1, 1.18, 1).normalize();
  const target = new THREE.Vector3();
  let camDist = 27;

  // luz: lua azulada com sombra, céu frio, lâmpada quente da casa (a luz que protege)
  scene.add(new THREE.HemisphereLight(0x7078e0, 0x221a3a, 1.5));
  const moon = new THREE.DirectionalLight(0xa8b4ff, 1.5);
  moon.position.set(-10, 16, 4);
  moon.castShadow = true;
  moon.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024);
  Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 50 });
  moon.shadow.bias = -0.0008;
  scene.add(moon);
  const porch = new THREE.PointLight(0xff9a3a, 38, 14, 1.4);
  porch.position.set(0.6, 1.6, 3.0);
  scene.add(porch);
  const inside = new THREE.PointLight(0xffb060, 10, 6, 1.8);
  inside.position.set(0, 1.2, 0);
  scene.add(inside);

  // chão com a grade do jogo
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshToonMaterial({ color: 0x2a2b5a }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(22, 22, 0x6a74d0, 0x6a74d0);
  grid.material.transparent = true;
  grid.material.opacity = 0.2;
  grid.position.y = 0.01;
  scene.add(grid);
  // poça de luz quente em volta da casa: a luz que protege
  const pc = document.createElement("canvas");
  pc.width = pc.height = 256;
  const pg = pc.getContext("2d");
  const grad = pg.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255,170,80,0.42)");
  grad.addColorStop(0.45, "rgba(255,130,60,0.18)");
  grad.addColorStop(1, "rgba(255,120,60,0)");
  pg.fillStyle = grad;
  pg.fillRect(0, 0, 256, 256);
  const poolTex = new THREE.CanvasTexture(pc);
  poolTex.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0.3, 0.03, 0.6);
  scene.add(pool);
  // anel da zona de construção, discreto
  const ring = new THREE.Mesh(new THREE.RingGeometry(8.9, 9.05, 64), new THREE.MeshBasicMaterial({ color: 0xff6a5a, transparent: true, opacity: 0.18 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  // cenário: casa, gerador, poste, cercas, árvores mortas, pedras
  const place = async (name, x, z, ry = 0, s = 1) => {
    const { root } = await instance(name);
    root.position.set(x, 0, z);
    root.rotation.y = ry;
    root.scale.setScalar(s);
    scene.add(root);
    return root;
  };
  const R = rng(7);
  const props = [
    place("casa", 0, 0, 0),
    place("poste", -2.6, 2.8, 0.6),
    place("carro_velho", -7.5, -5.5, 0.9),
    place("lapide", 6.5, -6.8, -0.3),
  ];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + R() * 0.5;
    const r = 13 + R() * 5;
    props.push(place(i % 2 ? "arvore_morta2" : "arvore_morta", Math.cos(a) * r, Math.sin(a) * r, R() * 6, 1 + R() * 0.3));
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    if (i % 6 === 2 || i % 6 === 3) continue;          // vãos por onde a horda entra
    props.push(place("cerca", Math.cos(a) * 10.5, Math.sin(a) * 10.5, -a + Math.PI / 2, 1.3));
  }
  for (let i = 0; i < 6; i++) {
    const a = R() * Math.PI * 2, r = 6 + R() * 9;
    props.push(place(R() > 0.5 ? "pedra" : "feno", Math.cos(a) * r, Math.sin(a) * r, R() * 6, 0.8 + R() * 0.5));
  }
  await Promise.all(props);

  // ------------------------------------------------------------ estado do mini-jogo
  const state = { energy: 50, kills: 0, build: null };
  const generators = [];
  const turrets = [];
  const zombies = [];
  const sparks = [];
  const shots = [];
  const bursts = [];
  const tracers = [];
  const occupied = [];   // {x,z} de tudo que foi construído
  const tmp = new THREE.Vector3();

  async function addGenerator(x, z, pop) {
    const root = await place("gerador", x, z, -0.6);
    const light = new THREE.PointLight(0x5ff3ff, 6, 4, 2);
    light.position.set(x, 1.1, z);
    scene.add(light);
    const g = { root, light, t: 2.5 + generators.length * 1.3, x, z };
    generators.push(g);
    occupied.push({ x, z });
    if (pop) popIn(root);
    return g;
  }
  async function addTurret(x, z) {
    const root = await place("torreta", x, z, 0, 1.5);
    const t = { root, cd: 0, x, z, recoil: 0 };
    turrets.push(t);
    occupied.push({ x, z });
    popIn(root);
    return t;
  }
  const pops = [];
  function popIn(root) {
    root.scale.multiplyScalar(0.01);
    pops.push({ root, t: 0, s: root.scale.x * 100 });
    burst(root.position.clone().setY(0.5), 0xffd84a, 16);
  }
  await addGenerator(2.9, 1.2, false);
  occupied.push({ x: -2.6, z: 2.8 });   // poste

  // ------------------------------------------------------------ zumbis
  let spawnT = 1.2;
  async function spawn() {
    let roll = R(), type = TYPES[0];
    for (const tp of TYPES) { if ((roll -= tp.w) <= 0) { type = tp; break; } }
    const { root, animations } = await instance(type.model);
    const a = R() * Math.PI * 2;
    const r = 18 + R() * 3;
    root.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    root.scale.setScalar((type.scale || 1) * 1.25);
    scene.add(root);
    const mixer = new THREE.AnimationMixer(root);
    const act = (n, once) => {
      const c = clip(animations, n);
      if (!c) return null;
      const ac = mixer.clipAction(c);
      if (once) { ac.setLoop(THREE.LoopOnce, 1); ac.clampWhenFinished = true; }
      return ac;
    };
    const z = { root, mixer, type, hp: type.hp, state: "walk", t: 0, walk: act("andar-loop"), attack: act("atacar"), die: act("morrer", true) };
    z.walk?.play();
    z.walk && (z.walk.time = R() * 2);
    z.mixer.timeScale = type.speed > 1 ? 1.6 : 1;
    zombies.push(z);
  }

  function hurt(z, dmg, at) {
    if (z.state === "dead") return;
    z.hp -= dmg;
    burst(at || z.root.position.clone().setY(0.8), 0xffe9a0, 8);
    // empurrão para trás
    tmp.copy(z.root.position).setY(0).normalize().multiplyScalar(0.25);
    z.root.position.add(tmp);
    if (z.hp <= 0) {
      z.state = "dead";
      z.t = 0;
      z.mixer.stopAllAction();
      z.mixer.timeScale = 1;
      z.die?.reset().play();
      state.kills++;
      ui.onKills(state.kills);
    }
  }

  // ------------------------------------------------------------ faíscas, tiros, partículas
  const sparkMat = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  function emitSpark(g) {
    const s = new THREE.Sprite(sparkMat);
    s.scale.setScalar(1.1);
    s.position.set(g.x, 1.2, g.z);
    scene.add(s);
    sparks.push({ s, t: 0, baseY: 2.1 + R() * 0.3, ox: (R() - 0.5) * 0.8, oz: (R() - 0.5) * 0.8, x: g.x, z: g.z });
  }
  function collect(sp) {
    const p = toScreen(sp.s.position);
    scene.remove(sp.s);
    sparks.splice(sparks.indexOf(sp), 1);
    ui.sparkFly(p.x, p.y, () => {
      state.energy += SPARK_VALUE;
      ui.onEnergy(state.energy, true);
    });
  }

  const shotGeo = new THREE.SphereGeometry(0.09, 8, 6);
  const shotMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
  function fire(t, z) {
    const m = new THREE.Mesh(shotGeo, shotMat);
    m.position.set(t.x, 0.75, t.z);
    scene.add(m);
    shots.push({ m, z });
    t.recoil = 1;
  }

  function burst(pos, color, n) {
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3);
    const v = [];
    for (let i = 0; i < n; i++) {
      p.set([pos.x, pos.y, pos.z], i * 3);
      v.push(new THREE.Vector3((R() - 0.5) * 4, R() * 4 + 1, (R() - 0.5) * 4));
    }
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.14, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(pts);
    bursts.push({ pts, v, t: 0 });
  }

  function tracer(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, blending: THREE.AdditiveBlending }));
    scene.add(line);
    tracers.push({ line, t: 0 });
  }

  // ------------------------------------------------------------ construção (prévia verde/vermelha)
  const ghosts = {};
  for (const kind of ["generator", "turret"]) {
    const { root } = await instance(kind === "generator" ? "gerador" : "torreta");
    if (kind === "turret") root.scale.setScalar(1.5);
    const mat = new THREE.MeshBasicMaterial({ color: 0x6dff8a, transparent: true, opacity: 0.55, depthWrite: false });
    root.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } });
    root.visible = false;
    scene.add(root);
    ghosts[kind] = { root, mat };
  }
  const cell = { x: 0, z: 0, ok: false, has: false };
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2();

  function pointerCell(ev) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.ray.intersectPlane(plane, tmp);
    if (!hit) return (cell.has = false);
    cell.x = Math.floor(hit.x) + 0.5;
    cell.z = Math.floor(hit.z) + 0.5;
    cell.has = true;
    const nearHouse = Math.abs(cell.x) < HOUSE_HALF + 0.4 && Math.abs(cell.z) < HOUSE_HALF + 0.4;
    const far = Math.hypot(cell.x, cell.z) > 8.8;
    const busy = occupied.some((o) => Math.hypot(o.x - cell.x, o.z - cell.z) < 1.1);
    cell.ok = !nearHouse && !far && !busy;
    return true;
  }
  function updateGhost() {
    for (const k in ghosts) ghosts[k].root.visible = false;
    if (!state.build || !cell.has) return;
    const g = ghosts[state.build];
    g.root.visible = true;
    g.root.position.set(cell.x, 0, cell.z);
    g.mat.color.set(cell.ok && state.energy >= COST[state.build] ? 0x6dff8a : 0xff5a4a);
  }

  function toScreen(v) {
    const r = canvas.getBoundingClientRect();
    tmp.copy(v).project(camera);
    return { x: r.left + (tmp.x * 0.5 + 0.5) * r.width, y: r.top + (-tmp.y * 0.5 + 0.5) * r.height };
  }
  function pick(ev, list, getPos, radius) {
    let best = null, bd = radius;
    for (const it of list) {
      const p = toScreen(getPos(it));
      const d = Math.hypot(p.x - ev.clientX, p.y - ev.clientY);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  const sparkAt = (ev) => pick(ev, sparks, (s) => s.s.position, mobile ? 48 : 38);
  const zombieAt = (ev) => pick(ev, zombies.filter((z) => z.state !== "dead"), (z) => tmp.copy(z.root.position).setY(0.9).clone(), mobile ? 46 : 36);

  async function tryBuild() {
    const kind = state.build;
    const count = kind === "generator" ? generators.length : turrets.length;
    if (count >= MAX[kind]) { ui.onHint("hud.max"); return; }
    if (!cell.ok) { ui.onHint("hud.blocked"); return; }
    if (state.energy < COST[kind]) { ui.onShort(); return; }
    state.energy -= COST[kind];
    ui.onEnergy(state.energy, false);
    const { x, z } = cell;
    occupied.push({ x, z });   // reserva já (a carga do modelo é assíncrona)
    if (kind === "generator") await addGenerator(x, z, true);
    else await addTurret(x, z);
    occupied.splice(occupied.findIndex((o) => o.x === x && o.z === z), 1);
    setBuild(null);
  }

  canvas.addEventListener("pointermove", (ev) => {
    if (state.build) { pointerCell(ev); updateGhost(); return; }
    canvas.classList.toggle("pointer", !!(sparkAt(ev) || zombieAt(ev)));
  });
  canvas.addEventListener("pointerleave", () => { cell.has = false; updateGhost(); });
  canvas.addEventListener("click", (ev) => {
    if (still) return;
    if (state.build) { pointerCell(ev); updateGhost(); tryBuild(); return; }
    const sp = sparkAt(ev);
    if (sp) return collect(sp);
    const z = zombieAt(ev);
    if (z) {
      const hitPos = z.root.position.clone().setY(0.9);
      tracer(new THREE.Vector3(0.6, 1.5, 2.0), hitPos);
      hurt(z, 1, hitPos);
    }
  });

  function setBuild(kind) {
    state.build = state.build === kind ? null : kind;
    canvas.classList.toggle("building", !!state.build);
    ui.onBuild(state.build);
    updateGhost();
  }

  // ------------------------------------------------------------ câmera e tamanho
  function frame() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // a casa vai para onde há espaço livre: à direita no computador (o texto ocupa a esquerda);
    // no celular, na faixa de baixo do topo, entre o texto e o HUD
    const desk = w > 900;
    // garante ~11 unidades de largura de cena mesmo em tela estreita (o campo de visão é vertical);
    // a névoa afina na mesma proporção para a cena não sumir de longe
    camDist = Math.max(33, 11 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (w / h)));
    scene.fog.density = 0.02 * 33 / camDist;
    target.set(0, 0, 0);
    camera.position.copy(target).addScaledVector(camDir, camDist);
    camera.lookAt(target);
    const px = desk ? w * 0.66 : w * 0.5;
    const py = desk ? h * 0.52 : h - 330;
    camera.setViewOffset(w, h, w / 2 - px, h / 2 - py, w, h);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(() => { frame(); if (still) renderer.render(scene, camera); }).observe(canvas);
  frame();

  // ------------------------------------------------------------ laço
  let running = false, visible = true, external = false, raf = 0, last = 0, time = 0;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    time += dt;
    step(dt);
    renderer.render(scene, camera);
  }
  function step(dt) {
    // lâmpadas tremem como lâmpada de gambiarra
    porch.intensity = 38 + Math.sin(time * 13) * 2 + (R() > 0.985 ? -16 : 0);
    // geradores
    for (const g of generators) {
      g.t -= dt;
      g.light.intensity = 5 + Math.sin(time * 6 + g.x) * 2;
      if (g.t <= 0 && sparks.length < 8) { g.t = 6.5; emitSpark(g); }
    }
    for (const sp of [...sparks]) {
      sp.t += dt;
      const k = Math.min(1, sp.t / 0.8);
      sp.s.position.set(sp.x + sp.ox * k, 1.2 + (sp.baseY - 1.2) * k + Math.sin(time * 3 + sp.ox * 9) * 0.08, sp.z + sp.oz * k);
      sp.s.scale.setScalar(1.0 + Math.sin(time * 8 + sp.oz * 7) * 0.12);
      if (sp.t > 9) collect(sp);      // coleta automática, como no jogo
    }
    // horda
    spawnT -= dt;
    const alive = zombies.filter((z) => z.state !== "dead").length;
    if (spawnT <= 0 && alive < (mobile ? 7 : 12)) {
      spawnT = Math.max(1.0, 2.6 - state.kills * 0.025);
      spawn();
    }
    for (const z of [...zombies]) {
      z.mixer.update(dt);
      const p = z.root.position;
      if (z.state === "walk") {
        const d = Math.hypot(p.x, p.z);
        if (d < 2.6) {
          z.state = "attack";
          z.walk?.stop();
          z.attack?.play();
        } else {
          tmp.set(-p.x, 0, -p.z).normalize();
          p.addScaledVector(tmp, z.type.speed * dt);
          const want = Math.atan2(tmp.x, tmp.z) + FACING;
          z.root.rotation.y += wrap(want - z.root.rotation.y) * Math.min(1, dt * 6);
        }
      } else if (z.state === "dead") {
        z.t += dt;
        if (z.t > 1.6) p.y -= dt * 0.7;
        if (z.t > 3.4) { scene.remove(z.root); zombies.splice(zombies.indexOf(z), 1); }
      }
    }
    // torretas
    for (const t of turrets) {
      t.cd -= dt;
      t.recoil = Math.max(0, t.recoil - dt * 6);
      let best = null, bd = 7.5;
      for (const z of zombies) {
        if (z.state === "dead") continue;
        const d = Math.hypot(z.root.position.x - t.x, z.root.position.z - t.z);
        if (d < bd) { bd = d; best = z; }
      }
      if (best) {
        const want = Math.atan2(best.root.position.x - t.x, best.root.position.z - t.z) + FACING;
        t.root.rotation.y += wrap(want - t.root.rotation.y) * Math.min(1, dt * 10);
        if (t.cd <= 0) { t.cd = 0.65; fire(t, best); }
      }
      const s = 1.5 * (1 - t.recoil * 0.06);
      if (!pops.some((p) => p.root === t.root)) t.root.scale.set(1.5, s, 1.5);
    }
    for (const s of [...shots]) {
      const z = s.z;
      tmp.copy(z.root.position).setY(0.8).sub(s.m.position);
      const d = tmp.length();
      if (d < 0.3 || z.state === "dead") {
        if (z.state !== "dead") hurt(z, 1, s.m.position.clone());
        scene.remove(s.m);
        shots.splice(shots.indexOf(s), 1);
      } else s.m.position.addScaledVector(tmp.normalize(), Math.min(d, 22 * dt));
    }
    for (const b of [...bursts]) {
      b.t += dt;
      const arr = b.pts.geometry.attributes.position.array;
      b.v.forEach((v, i) => {
        v.y -= 9 * dt;
        arr[i * 3] += v.x * dt; arr[i * 3 + 1] = Math.max(0.02, arr[i * 3 + 1] + v.y * dt); arr[i * 3 + 2] += v.z * dt;
      });
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = 1 - b.t / 0.6;
      if (b.t > 0.6) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(bursts.indexOf(b), 1); }
    }
    for (const tr of [...tracers]) {
      tr.t += dt;
      tr.line.material.opacity = 1 - tr.t / 0.12;
      if (tr.t > 0.12) { scene.remove(tr.line); tr.line.geometry.dispose(); tracers.splice(tracers.indexOf(tr), 1); }
    }
    for (const p of [...pops]) {
      p.t += dt;
      const k = Math.min(1, p.t / 0.35);
      const e = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);   // easeOutBack
      p.root.scale.setScalar(p.s * Math.max(0.01, e));
      if (k >= 1) pops.splice(pops.indexOf(p), 1);
    }
  }

  function update() {
    const want = visible && !external && !document.hidden && !still;
    if (want && !running) { running = true; last = 0; raf = requestAnimationFrame(tick); }
    if (!want && running) { running = false; cancelAnimationFrame(raf); }
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(canvas);
  document.addEventListener("visibilitychange", update);

  if (still) {
    // movimento reduzido: cena parada, alguns zumbis ao longe, nada de mini-jogo
    for (let i = 0; i < 5; i++) await spawn();
    zombies.forEach((z, i) => {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      z.root.position.set(Math.cos(a) * 8, 0, Math.sin(a) * 8);
      z.root.rotation.y = Math.atan2(-z.root.position.x, -z.root.position.z);
      z.mixer.update(0.3);
    });
    renderer.render(scene, camera);
  }
  ui.onEnergy(state.energy, false);
  canvas.classList.add("ready");
  update();

  return {
    interactive: !still,
    setBuild,
    cancelBuild: () => state.build && setBuild(null),
    energy: () => state.energy,
    setPaused(p) { external = p; update(); },
    // depuração (só com #debug na URL): avança a simulação sem desenhar
    simulate(sec) { for (let i = 0; i < sec * 30; i++) { time += 1 / 30; step(1 / 30); } },
    debug: () => ({ zombies: zombies.map((z) => [z.state, +z.root.position.x.toFixed(1), +z.root.position.z.toFixed(1)]), sparks: sparks.length, time: +time.toFixed(1), energy: state.energy }),
  };
}
