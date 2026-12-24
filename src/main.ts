// A Christmas cabin lit entirely while it runs. There are no lightmaps, light probes or baked shadows: change a lamp,
// put out the fire or hang another ornament, and the whole room answers in the next frames.
import * as T from "three/webgpu";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { pass, uniform, uv, vec3, vec4 } from "three/tsl";
import { v } from "./kit.ts";
import { fir, garland, reach, tip } from "./tree.ts";
import { cabin, fire, flames, half, hearth, outside, rug, skyLight } from "./room.ts";
import { candles, furnish, hang, lantern, type Kind } from "./props.ts";

const renderer = new T.WebGPURenderer({ antialias: false });
document.body.prepend(renderer.domElement);
await renderer.init();
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 130);
scene.name = "Christmas cabin";
scene.environment = skyLight();
scene.environmentIntensity = 1;
// Haze between the pines. It starts beyond the walls.
scene.fog = new T.Fog(new T.Color(0.045, 0.125, 0.33), 11, 75);
cabin(scene);
// The tree and what lies around it, built at the size of a tall fir and set up as a small one.
const small = 0.56, set = new T.Group();
set.name = "Tree and presents";
set.scale.setScalar(small);
scene.add(set);
rug(set);
const snowfall = outside(scene), tree = fir(set), lamps = garland(set), { hung, put } = furnish(scene, set);
const hangs = [v(1.1, 2.45, 2.5), v(-0.35, 2.5, -1.7)];
hangs.forEach(at => lantern(scene, at));

const moon = new T.DirectionalLight(0xb4ccff, 5.6);
moon.position.set(3.4, 6.2, -9.8); moon.target.position.set(1.1, 0, -1.9);
moon.castShadow = true; moon.userData.angularDiameter = 1.2;
moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 30 });
moon.shadow.bias = -0.0004;
const flame = new T.PointLight(0xff6a24, 1, 16, 2);
flame.position.set(hearth.x, 0.42, hearth.z - 0.12); flame.castShadow = true; flame.userData.radius = 0.16;
const glow = new T.PointLight(0xffa04c, 1, 8, 2);
glow.position.copy(candles.reduce((a, b) => a.add(b), v(0, 0, 0)).divideScalar(candles.length)).add(v(0, 0.1, 0.22));
glow.castShadow = true; glow.userData.radius = 0.12;
const lanterns = [11, 15].map((power, i) => {
  const light = new T.PointLight(0xffd9b4, power, 16, 2);
  light.position.copy(hangs[i]); light.castShadow = true; light.userData.radius = 0.08;
  return light;
});
scene.add(moon, moon.target, flame, glow, ...lanterns);
for (const light of [flame, glow, ...lanterns, ...lamps.lights]) { light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.002; light.shadow.camera.near = 0.03; }

// What the visitor can change.
const state = { lamps: "warm" as "warm" | "colour" | "off", level: 0.6, fire: 1, traced: true };
const warm = new T.Color(1, 0.69, 0.38), white = new T.Color(1, 0.72, 0.42), party = [0xff2418, 0xffa21c, 0x2bdc4a, 0x2f6bff, 0xff3f9e].map(c => new T.Color(c));
function relight() {
  const gain = state.lamps === "off" ? 0 : (state.level / 0.6) ** 1.6, colour = state.lamps === "colour", c = new T.Color();
  for (let i = 0; i < lamps.count; i++) lamps.bulbs.setColorAt(i, c.copy(colour ? party[i % party.length] : white).multiplyScalar(0.05 + 13 * gain));
  lamps.bulbs.instanceColor!.needsUpdate = true;
  lamps.lights.forEach((light, i) => { light.color.copy(colour ? party[i % party.length] : warm); light.intensity = 0.55 * gain * (colour ? 1.25 : 1); });
}
relight();

const view = pass(scene, camera), beauty = view.getTextureNode();
const shine = bloom(beauty, 0.085, 0.3, 2.4), fade = uniform(1);
const vignette = uv().sub(0.5).length().pow(2.2).mul(0.55).oneMinus();
const pipeline = new T.RenderPipeline(renderer, vec4(beauty.rgb.add(shine.rgb).mul(vignette).mul(fade).max(vec3(0)), 1));

// The camera orbits the tree and stays inside the walls.
const hook = globalThis as { __CABIN?: { view?: string; lamps?: typeof state.lamps; fire?: number; raster?: boolean } };
const deg = Math.PI / 180;
/** Fixed views: camera position, yaw to the right and pitch in degrees. */
const shots: Record<string, [number, number, number, number, number]> = {
  first: [0.061, 0.7, 2.0, 2.7, -1.43], middle: [-0.01, 0.7, 2.03, 0.35, -1.43], last: [-0.08, 0.7, 2.06, -2, -1.43],
  yard: [1.45, 1.25, -2.9, 12, -3],
  shelf: [-1.7, 1.2, 1.6, 62, -8], sofa: [0.9, 1.1, -2.2, 170, -8], ball: [0.09, 0.62, 0.95, 0, -3], fire: [-0.9, 0.85, -0.9, -17, -6], door: [2.6, 1.1, 0.6, -82, -5], floor: [1.7, 1.3, 1.2, 3, -20],
};
const still = hook.__CABIN?.view ? shots[hook.__CABIN.view] : undefined;
const home = { turn: 0.04, tilt: 0.02, dist: 2.06 }, orbit = { ...home }, goal = { ...home }, focus = v(0.06, 0.66, 0);
let idle = 0;
function aimCamera(dt: number) {
  if (still) {
    camera.position.set(still[0], still[1], still[2]);
    camera.rotation.set(still[4] * deg, -still[3] * deg, 0, "YXZ");
    return;
  }
  const k = 1 - Math.exp(-dt * 9);
  for (const key of ["turn", "tilt", "dist"] as const) orbit[key] += (goal[key] - orbit[key]) * k;
  const dir = v(Math.sin(orbit.turn) * Math.cos(orbit.tilt), Math.sin(orbit.tilt), Math.cos(orbit.turn) * Math.cos(orbit.tilt));
  let d = orbit.dist;
  const limits = [half.x - 0.25, half.h - 0.5, half.z - 0.25], f = focus.toArray(), n = dir.toArray();
  n.forEach((c, i) => { if (Math.abs(c) > 1e-4) d = Math.min(d, ((c > 0 ? limits[i] : i === 1 ? 0.12 : -limits[i]) - f[i]) / c); });
  camera.position.copy(focus).addScaledVector(dir, d);
  camera.lookAt(focus);
}
const fit = () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = 43.5;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
};
addEventListener("resize", fit);
fit();

const canvas = renderer.domElement, ray = new T.Raycaster(), centre = v(0, 0, 0);
let held: T.Group | undefined, down = false;
const point = (e: PointerEvent) => ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
canvas.addEventListener("pointerdown", e => {
  down = true; idle = 0;
  canvas.setPointerCapture(e.pointerId);
  point(e);
  let best = 0.045;
  for (const g of hung) {
    g.getWorldPosition(centre).y -= 0.04;
    const away = ray.ray.distanceToPoint(centre), front = centre.clone().sub(camera.position).dot(ray.ray.direction) < camera.position.distanceTo(focus) + 0.1;
    if (front && away < best) { best = away; held = g; }
  }
});
canvas.addEventListener("pointermove", e => {
  if (!down) return;
  if (!held) {
    goal.turn -= e.movementX * 0.0055;
    goal.tilt = T.MathUtils.clamp(goal.tilt + e.movementY * 0.004, -0.22, 0.75);
    return;
  }
  // Walk along the ray until it meets the outline of the tree.
  point(e);
  const p = v(0, 0, 0);
  for (let t = 0.3; t < 5; t += 0.005) {
    ray.ray.at(t, p).divideScalar(small);
    if (p.y > 0.42 && p.y < tip - 0.12 && Math.hypot(p.x, p.z) < reach(p.y) * 0.88 + 0.05) { hang(held, Math.atan2(p.z, p.x), p.y); break; }
  }
});
const release = () => { down = false; held = undefined; };
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("wheel", e => { idle = 0; zoom(e.deltaY * 0.0012); }, { passive: true });
const zoom = (by: number) => { goal.dist = T.MathUtils.clamp(goal.dist * Math.exp(by), 0.75, 3.6); };

// Controls, in ordinary HTML over the scene.
const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const pick = (group: string, value: string) => document.querySelectorAll(`[data-${group}]`).forEach(b => b.classList.toggle("on", b.getAttribute(`data-${group}`) === value));
const host = (globalThis as { __native?: { sys: { mode: string } } }).__native?.sys;
// A browser has no ray tracing to switch.
if (!host) document.querySelector("[data-trace]")?.closest(".row")?.remove();
function trace(on: boolean) {
  state.traced = on;
  if (host) host.mode = on ? "hybrid" : "maps";
  pick("trace", on ? "on" : "off");
}
document.querySelectorAll("[data-lamps]").forEach(b => b.addEventListener("click", () => { state.lamps = b.getAttribute("data-lamps") as typeof state.lamps; pick("lamps", state.lamps); relight(); }));
document.querySelectorAll("[data-fire]").forEach(b => b.addEventListener("click", () => { state.fire = Number(b.getAttribute("data-fire")); pick("fire", String(state.fire)); }));
document.querySelectorAll("[data-trace]").forEach(b => b.addEventListener("click", () => trace(b.getAttribute("data-trace") === "on")));
let added = 0;
document.querySelectorAll("[data-hang]").forEach(b => b.addEventListener("click", () => {
  const angle = Math.PI / 2 - orbit.turn + (((added * 0.618) % 1) - 0.5) * 1.5;
  put(b.getAttribute("data-hang") as Kind, angle, 0.75 + ((added * 0.382 + 0.3) % 1) * 1, added++);
}));
$("near")?.addEventListener("click", () => zoom(-0.18));
$("far")?.addEventListener("click", () => zoom(0.18));
$("home")?.addEventListener("click", () => Object.assign(goal, { ...home, turn: home.turn + Math.round((goal.turn - home.turn) / (2 * Math.PI)) * 2 * Math.PI }));
$<HTMLInputElement>("level")?.addEventListener("input", e => { state.level = Number((e.target as HTMLInputElement).value); relight(); });
addEventListener("keydown", e => { if (e.code === "KeyT" && !e.repeat) trace(!state.traced); });

if (hook.__CABIN?.lamps) { state.lamps = hook.__CABIN.lamps; relight(); }
if (hook.__CABIN?.fire !== undefined) state.fire = hook.__CABIN.fire;
if (hook.__CABIN?.raster) trace(false);

let last = 0, burning = state.fire, frames = 0;
function step(now: number) {
  const t = now / 1000, dt = Math.min(0.05, Math.max(0, t - last));
  last = t; idle += dt;
  if (idle > 12) goal.turn += dt * 0.06;
  aimCamera(frames ? dt : 1);
  burning += (state.fire - burning) * (1 - Math.exp(-dt * 2.2));
  const flicker = 1 + 0.13 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.08 * Math.sin(t * 13.7 + 2) + 0.05 * Math.sin(t * 23.1);
  fire.value = burning;
  flame.intensity = 13 * burning * flicker;
  flame.position.x = hearth.x + 0.025 * Math.sin(t * 5.1); flame.position.y = 0.42 + 0.02 * Math.sin(t * 8.7);
  glow.intensity = 1.1 * (1 + 0.03 * Math.sin(t * 9.1));
  for (const f of flames) f.rotation.y = Math.atan2(camera.position.x - f.position.x, camera.position.z - f.position.z);
  snowfall(t);
  pipeline.render();
  frames++;
}
aimCamera(1);
const built = performance.now();
await view.compileAsync(renderer);
console.log("cabin ready", Math.round(performance.now()), "ms, scene built at", Math.round(built), "twigs", tree.twigs, "lamps", lamps.count);
document.body.classList.add("ready");
await renderer.setAnimationLoop(step);
