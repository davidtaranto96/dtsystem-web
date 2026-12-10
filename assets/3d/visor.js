/* Visor 3D de /3d/: un solo modelo por vez, three.js servido desde el sitio.
   Los personajes y La Torre son GLB con Draco (achicados en Blender); el saco de
   Saurium se arma en código, igual que en sauriumchukum.com, con sus dos texturas. */
import * as THREE from "three";
import { OrbitControls } from "/assets/vendor/three-addons/controls/OrbitControls.js";
import { GLTFLoader } from "/assets/vendor/three-addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "/assets/vendor/three-addons/loaders/DRACOLoader.js";
import { RoundedBoxGeometry } from "/assets/vendor/three-addons/geometries/RoundedBoxGeometry.js";

const BASE = "/assets/3d/modelos/";
const raiz = document.querySelector("[data-visor]");
const escenario = raiz.querySelector(".v3-escena");
const poster = raiz.querySelector(".v3-poster");
const estado = raiz.querySelector(".v3-estado");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, innerWidth < 720 ? 1.75 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.domElement.className = "v3-canvas";
escenario.appendChild(renderer.domElement);

const escena = new THREE.Scene();
escena.add(new THREE.HemisphereLight(0xfff6ee, 0x8a8f99, 1.6));
const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(3, 5, 4); escena.add(sol);
const relleno = new THREE.DirectionalLight(0xcfe0ee, 0.7); relleno.position.set(-4, 2, -3); escena.add(relleno);

const camara = new THREE.PerspectiveCamera(35, 1, 0.05, 2000);
const controles = new OrbitControls(camara, renderer.domElement);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enablePan = false;
controles.autoRotate = !reduce;
controles.autoRotateSpeed = 1.2;
controles.addEventListener("start", () => { controles.autoRotate = false; raiz.classList.add("v3-usado"); pedir(); });
controles.addEventListener("change", pedir);

const draco = new DRACOLoader().setDecoderPath("/assets/vendor/draco/");
const gltf = new GLTFLoader().setDRACOLoader(draco);
const cache = new Map();
let actual = null, pedido = 0;

function encuadrar(obj, op = {}) {
  const caja = new THREE.Box3().setFromObject(obj);
  const centro = caja.getCenter(new THREE.Vector3());
  const r = caja.getSize(new THREE.Vector3()).length() / 2;
  camara.fov = op.fov || 35;
  const dist = r / Math.sin(THREE.MathUtils.degToRad(camara.fov) / 2) * (op.lejos || 1);
  const mira = op.mira ? new THREE.Vector3(centro.x, caja.min.y + (caja.max.y - caja.min.y) * op.mira, centro.z) : centro;
  controles.target.copy(mira);
  const dir = new THREE.Vector3(...(op.dir || [0.35, 0.18, 1])).normalize();
  camara.position.copy(mira).addScaledVector(dir, dist);
  camara.near = dist / 100; camara.far = dist * 20; camara.updateProjectionMatrix();
  controles.minDistance = dist * (op.cerca || 0.35);
  controles.maxDistance = dist * 1.8;
  controles.maxPolarAngle = op.polar || Math.PI;
  controles.update();
}

async function cargarGLB(archivo) {
  const g = await gltf.loadAsync(BASE + archivo);
  return g.scene;
}

/* El saco: el mismo armado que en sauriumchukum.com (caja redondeada hinchada y la cara impresa encima) */
async function armarSaco() {
  const tl = new THREE.TextureLoader();
  const [frente, lado] = await Promise.all([tl.loadAsync(BASE + "bag-front.webp"), tl.loadAsync(BASE + "bag-side.webp")]);
  [frente, lado].forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; });
  const bulto = (x, y) => {
    const fx = Math.cos(Math.min(1, Math.abs(x) / 0.74) * Math.PI / 2);
    const fy = Math.cos(Math.min(1, Math.abs(y) / 1.05) * Math.PI / 2);
    return Math.pow(Math.max(0, fx * fy), 0.75);
  };
  const saco = new THREE.Group();
  const cuerpo = new RoundedBoxGeometry(1.46, 2.06, 0.46, 8, 0.11);
  const p = cuerpo.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setZ(i, z + (z >= 0 ? 1 : -1) * 0.085 * bulto(p.getX(i), p.getY(i))); }
  cuerpo.computeVertexNormals();
  saco.add(new THREE.Mesh(cuerpo, new THREE.MeshStandardMaterial({ map: lado, roughness: 0.9 })));
  const cara = () => {
    const g = new THREE.PlaneGeometry(1.40, 1.98, 32, 40); const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) q.setZ(i, 0.237 + 0.088 * bulto(q.getX(i), q.getY(i)));
    g.computeVertexNormals(); return g;
  };
  const matCara = new THREE.MeshStandardMaterial({ map: frente, roughness: 0.88 });
  saco.add(new THREE.Mesh(cara(), matCara));
  const atras = new THREE.Mesh(cara(), matCara); atras.rotation.y = Math.PI; saco.add(atras);
  const matCostura = new THREE.MeshStandardMaterial({ map: lado, roughness: 0.96 });
  for (const y of [1.02, -1.02]) { const c = new THREE.Mesh(new RoundedBoxGeometry(1.44, 0.08, 0.12, 3, 0.035), matCostura); c.position.y = y; saco.add(c); }
  return saco;
}

const MODELOS = {
  saco: { armar: armarSaco, op: { dir: [0.5, 0.15, 1], cerca: 0.45 } },
  torre: { armar: () => cargarGLB("la-torre.glb"), op: { fov: 42, dir: [0.45, 0.3, -1], mira: 0.42, polar: Math.PI * 0.495, cerca: 0.25, lejos: 1.05 } },
};

function personaje(id) {
  return { armar: async () => { const m = await cargarGLB(id + ".glb"); m.rotation.y = -Math.PI / 2; return m; }, op: { dir: [0, 0.12, 1], cerca: 0.3 } };
}

async function mostrar(id, posterUrl) {
  const n = ++pedido;
  raiz.setAttribute("aria-busy", "true");
  estado.hidden = false;
  if (posterUrl && !cache.has(id)) { raiz.classList.remove("v3-listo"); poster.src = posterUrl; }
  const def = MODELOS[id] || personaje(id);
  const t0 = performance.now();
  try {
    let obj = cache.get(id);
    if (!obj) { obj = await def.armar(); cache.set(id, obj); }
    if (n !== pedido) return;
    if (actual) escena.remove(actual);
    actual = obj; escena.add(obj);
    controles.autoRotate = !reduce;
    encuadrar(obj, def.op);
    raiz.classList.add("v3-listo");
    raiz.dataset.cargado = id;
    raiz.dataset.ms = Math.round(performance.now() - t0);
    pedir();
  } catch (e) {
    console.warn("No se pudo cargar el modelo", id, e);
    if (n === pedido) raiz.classList.add("v3-error");
  } finally {
    if (n === pedido) { estado.hidden = true; raiz.removeAttribute("aria-busy"); }
  }
}

/* Dibujar solo cuando hace falta: con auto-rotate o mientras el amortiguado se asienta */
let raf = 0, visible = true, quietos = 0;
function pedir() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(cuadro); }
function cuadro() {
  raf = 0;
  const antes = camara.position.clone();
  controles.update();
  renderer.render(escena, camara);
  quietos = camara.position.distanceToSquared(antes) < 1e-10 ? quietos + 1 : 0;
  if (controles.autoRotate || quietos < 3) pedir();
}

function medir() {
  const w = escenario.clientWidth, h = escenario.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camara.aspect = w / h; camara.updateProjectionMatrix(); pedir();
}
new ResizeObserver(medir).observe(escenario);
new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) pedir(); }).observe(escenario);
document.addEventListener("visibilitychange", pedir);

/* Selectores */
const chips = raiz.querySelectorAll("[data-ver]");
const elenco = raiz.querySelector(".v3-elenco");
let personajeActual = elenco.querySelector("[aria-pressed=true]")?.dataset.personaje || "director";
function marcar(lista, el) { lista.forEach((c) => c.setAttribute("aria-pressed", c === el ? "true" : "false")); }
chips.forEach((c) => c.addEventListener("click", () => {
  marcar(chips, c);
  const ver = c.dataset.ver;
  elenco.hidden = ver !== "personajes";
  const cara = elenco.querySelector(`[data-personaje="${personajeActual}"]`);
  mostrar(ver === "personajes" ? personajeActual : ver, ver === "personajes" ? cara.dataset.poster : c.dataset.poster);
}));
const caras = elenco.querySelectorAll("[data-personaje]");
caras.forEach((c) => c.addEventListener("click", () => { marcar(caras, c); personajeActual = c.dataset.personaje; mostrar(personajeActual, c.dataset.poster); }));

/* Inglés: el mismo dt-lang que usa la portada */
let lang = "es"; try { lang = localStorage.getItem("dt-lang") || "es"; } catch (e) {}
if (lang === "en") document.querySelectorAll("[data-en]").forEach((el) => { el.textContent = el.dataset.en; });
if (lang === "en") document.querySelectorAll("[data-en-label]").forEach((el) => el.setAttribute("aria-label", el.dataset.enLabel));

window.__visor3d = { camara, controles };
medir();
mostrar(personajeActual);
