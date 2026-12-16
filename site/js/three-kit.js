// Peças comuns do 3D do site: carregador de modelos com cache, material toon (2–3 faixas de luz, como o shader do
// jogo), textura de brilho das faíscas.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
const cache = new Map();

// gradiente de 3 faixas para o MeshToonMaterial
let gradient = null;
export function toonGradient() {
  if (gradient) return gradient;
  const data = new Uint8Array([70, 160, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

// troca os materiais PBR do glb por toon, mantendo cor e emissão (janelas, lâmpadas)
function toonify(root) {
  const made = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const src = Array.isArray(o.material) ? o.material : [o.material];
    const out = src.map((m) => {
      if (made.has(m)) return made.get(m);
      const t = new THREE.MeshToonMaterial({ color: m.color ? m.color.clone() : 0xffffff, gradientMap: toonGradient() });
      if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.01) {
        t.emissive = m.emissive.clone();
        t.emissiveIntensity = (m.emissiveIntensity ?? 1) * 1.2;
      }
      if (m.transparent) { t.transparent = true; t.opacity = m.opacity; }
      made.set(m, t);
      return t;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}

/** Carrega um modelo de site/models (uma vez só) e devolve {scene, animations}. */
export function loadModel(name) {
  if (!cache.has(name)) {
    cache.set(name, loader.loadAsync(`models/${name}.glb`).then((g) => {
      toonify(g.scene);
      return g;
    }));
  }
  return cache.get(name);
}

/** Cópia independente de um modelo carregado (animação por nós: clone simples basta). */
export async function instance(name) {
  const g = await loadModel(name);
  const root = g.scene.clone(true);
  return { root, animations: g.animations };
}

export function clip(animations, name) {
  return animations.find((a) => a.name === name) || null;
}

// textura radial para faíscas e brilhos (aditiva)
let glow = null;
export function glowTexture() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.18, "rgba(255,240,170,0.95)");
  r.addColorStop(0.45, "rgba(95,243,255,0.35)");
  r.addColorStop(1, "rgba(95,243,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  glow = new THREE.CanvasTexture(c);
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const coarse = () => window.matchMedia("(pointer: coarse)").matches;
