// Shared helpers: seeded numbers, materials and boards cut from real geometry.
import * as T from "three/webgpu";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

let seed = 20261224;
export const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
export const between = (a: number, b: number) => a + rand() * (b - a);
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

const files = {
  barkColor: "bark-color", barkNormal: "bark-normal", beamColor: "beam-color", beamNormal: "beam-normal",
  oakColor: "oak-color", oakNormal: "oak-normal", oakArm: "oak-arm", rockColor: "rock-color",
  rockNormal: "rock-normal", rockArm: "rock-arm", knitNormal: "knit-normal", velvetNormal: "velvet-normal",
  snowNormal: "snow-normal",
};
type Name = keyof typeof files;
const loader = new T.TextureLoader();
const names = Object.keys(files) as Name[];
const loaded = await Promise.all(names.map(async name => {
  const map = await loader.loadAsync(new URL(`./assets/${files[name]}.jpg`, import.meta.url).href);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  if (name.endsWith("Color")) map.colorSpace = T.SRGBColorSpace;
  return map;
}));
export const maps = Object.fromEntries(names.map((name, i) => [name, loaded[i]])) as Record<Name, T.Texture>;

const std = (p: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial(p);
const scale = (n: number) => new T.Vector2(n, n);
export const mats = {
  wall: std({ color: 0x9c7657, map: maps.oakColor, normalMap: maps.oakNormal, normalScale: scale(2.2), roughnessMap: maps.oakArm, roughness: 0.95, vertexColors: true }),
  floor: std({ color: 0xf6e2ca, map: maps.oakColor, normalMap: maps.oakNormal, roughnessMap: maps.oakArm, roughness: 0.62, vertexColors: true }),
  beam: std({ color: new T.Color(1.9, 1.3, 0.92), map: maps.beamColor, normalMap: maps.beamNormal, normalScale: scale(1.5), roughness: 0.62, vertexColors: true }),
  rock: std({ color: 0x8c8078, map: maps.rockColor, normalMap: maps.rockNormal, normalScale: scale(1.4), roughnessMap: maps.rockArm, roughness: 1, vertexColors: true }),
  bark: std({ color: 0xb59a86, map: maps.barkColor, normalMap: maps.barkNormal, normalScale: scale(1.6), roughness: 0.92 }),
  mortar: std({ color: 0x2b2420, roughness: 1 }),
  brass: std({ color: 0xe0a04c, metalness: 1, roughness: 0.27 }),
  gold: std({ color: 0xf3bd68, metalness: 1, roughness: 0.34 }),
  copper: std({ color: 0xe88748, metalness: 0.7, roughness: 0.3 }),
  iron: std({ color: 0x26221f, metalness: 0.8, roughness: 0.5 }),
  wax: std({ color: 0xf2e3cb, roughness: 0.55, emissive: 0x5a2606, emissiveIntensity: 0.5 }),
  snow: std({ color: 0xe9f0fb, normalMap: maps.snowNormal, roughness: 0.85 }),
};
export const fabric = (color: number, roughness = 0.95, map = maps.knitNormal, bump = 1) =>
  std({ color, roughness, normalMap: map, normalScale: scale(bump), side: T.DoubleSide });

/** Texture coordinates in metres, one axis following the grain, whichever way the face points. */
export function grainUV(g: T.BufferGeometry, along: 0 | 1 | 2, size: number, random = true) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = v(0, 0, 0), b = v(0, 0, 0), c = v(0, 0, 0), du = random ? rand() : 0, dv = random ? rand() : 0;
  const others = [0, 1, 2].filter(i => i !== along);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a)).toArray().map(Math.abs);
    const face = n.indexOf(Math.max(...n));
    const across = face === along ? others[0] : others.find(i => i !== face)!;
    const up = face === along ? others[1] : along;
    [a, b, c].forEach((q, k) => {
      uv[(i + k) * 2] = q.getComponent(across) / size + du;
      uv[(i + k) * 2 + 1] = q.getComponent(up) / size + dv;
    });
  }
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  return g;
}

export function tint(g: T.BufferGeometry, r: number, gg = r, b = r) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([r, gg, b], i * 3);
  return g.setAttribute("color", new T.BufferAttribute(c, 3));
}

/** One board with softened edges, centred at x, y, z. */
export function board(x: number, y: number, z: number, w: number, h: number, d: number, size = 1.1, edge = 0.006, shade = 0.22) {
  const box = new RoundedBoxGeometry(w, h, d, 1, Math.min(edge, w / 3, h / 3, d / 3));
  const g = box.index ? box.toNonIndexed() : box;
  const dims = [w, h, d];
  grainUV(g, dims.indexOf(Math.max(...dims)) as 0 | 1 | 2, size);
  const s = 1 - shade + rand() * shade * 1.6;
  tint(g, s, s * between(0.95, 1.02), s * between(0.9, 1.02));
  return g.translate(x, y, z);
}

export function add(parent: T.Object3D, name: string, g: T.BufferGeometry | T.BufferGeometry[], m: T.Material) {
  const mesh = new T.Mesh(Array.isArray(g) ? mergeGeometries(g.map(plain))! : g, m);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export function plain(g: T.BufferGeometry) {
  const out = g.index ? g.toNonIndexed() : g;
  for (const key of Object.keys(out.attributes)) if (!["position", "normal", "uv", "color"].includes(key)) out.deleteAttribute(key);
  return out;
}

/** Rows of boards. `spans` gives the parts of a row that are covered, so windows are real openings. */
export function planks(rows: number, height: number, thick: number, length: number, spans: (row: number) => [number, number][], shade = 0.22) {
  const out: T.BufferGeometry[] = [];
  for (let r = 0; r < rows; r++) for (const [from, to] of spans(r)) {
    let x = from - (rand() * length) / 2;
    while (x < to - 0.02) {
      const next = x + length * between(0.7, 1.25);
      const a = Math.max(x, from), b = Math.min(next, to);
      if (b - a > 0.03) out.push(board((a + b) / 2, (r + 0.5) * height, 0, b - a - 0.002, height - 0.003, thick, 1.1, 0.007, shade));
      x = next;
    }
  }
  return mergeGeometries(out)!;
}

const lattice = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x: number, y: number, z: number) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t), fx = s(x - X), fy = s(y - Y), fz = s(z - Z);
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const a = i & 1, b = (i >> 1) & 1, c = i >> 2;
    sum += lattice(X + a, Y + b, Z + c) * (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz);
  }
  return sum * 2 - 1;
}

/** A hewn stone. The faces share one displacement, so the seams stay closed. */
export function stone(x: number, y: number, z: number, w: number, h: number, d: number) {
  const g = new T.BoxGeometry(w, h, d, Math.ceil(w / 0.035), Math.ceil(h / 0.035), Math.ceil(d / 0.07)).toNonIndexed();
  grainUV(g, 1, 0.9);
  const p = g.attributes.position, key = rand() * 90, half = [w / 2, h / 2, d / 2], r = 0.016;
  const q = v(0, 0, 0), inner = v(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    inner.set(...(q.toArray().map((c, k) => T.MathUtils.clamp(c, -half[k] + r, half[k] - r)) as [number, number, number]));
    const n = q.sub(inner);
    if (n.lengthSq() > 0) n.normalize();
    const a = inner.x + key, b = inner.y, c = inner.z;
    const push = noise(a * 9, b * 9, c * 9) * 0.007 + noise(a * 27, b * 27, c * 27) * 0.005;
    inner.addScaledVector(n, r + push);
    p.setXYZ(i, inner.x, inner.y, inner.z);
  }
  smooth(g);
  const s = between(0.55, 1.12);
  tint(g, s * between(0.95, 1.08), s, s * between(0.86, 1));
  return g.translate(x, y, z);
}

/** Average normals over equal positions while each face keeps its own texture coordinates. */
export function smooth(g: T.BufferGeometry) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, sums = new Map<string, T.Vector3>(), keys: string[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    keys.push(k);
    const sum = sums.get(k) ?? v(0, 0, 0);
    sum.x += n.getX(i); sum.y += n.getY(i); sum.z += n.getZ(i);
    sums.set(k, sum);
  }
  sums.forEach(s => s.normalize());
  keys.forEach((k, i) => { const s = sums.get(k)!; n.setXYZ(i, s.x, s.y, s.z); });
  return g;
}
