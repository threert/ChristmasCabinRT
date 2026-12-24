// Furniture, presents and the ornaments that can be hung on the tree.
import * as T from "three/webgpu";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { add, between, board, fabric, maps, mats, noise, plain, rand, smooth, tint, v } from "./kit.ts";
import { reach, tip } from "./tree.ts";
import { half, hearth, wreath } from "./room.ts";

const rounded = (w: number, h: number, d: number, r: number, s = 4) => plain(new RoundedBoxGeometry(w, h, d, s, r));

/** A stuffed cushion: a box whose faces swell. */
function cushion(w: number, h: number, d: number, puff: number, r = 0.05) {
  const g = new RoundedBoxGeometry(w, h, d, 10, r), p = g.attributes.position, uvs = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w * 2, y = p.getY(i) / h * 2, z = p.getZ(i) / d * 2, sag = 0.006 * noise(x * 3, y * 3 + w, z * 3);
    const f = (a: number, b: number) => (1 - Math.min(1, a * a)) * (1 - Math.min(1, b * b));
    p.setXYZ(i, p.getX(i) + Math.sign(x) * puff * 0.35 * f(y, z) * Math.abs(x), p.getY(i) + Math.sign(y) * puff * f(x, z) * Math.abs(y) + sag, p.getZ(i) + Math.sign(z) * puff * 0.5 * f(x, y) * Math.abs(z));
    uvs.setXY(i, (p.getX(i) + p.getZ(i) * 0.7) * 3, (p.getY(i) + p.getZ(i) * 0.7) * 3);
  }
  return smooth(plain(g));
}

function sofa(scene: T.Object3D) {
  const g = new T.Group(), green = fabric(0x1f4a31, 0.86, maps.velvetNormal, 0.6), red = fabric(0x9d1b20, 0.95);
  g.name = "Sofa";
  add(g, "Sofa", [
    cushion(2.0, 0.2, 0.86, 0.005, 0.05).translate(0, 0.27, 0), cushion(0.86, 0.17, 0.72, 0.035, 0.06).translate(-0.44, 0.45, 0.05), cushion(0.86, 0.17, 0.72, 0.035, 0.06).translate(0.44, 0.45, 0.05),
    cushion(1.95, 0.72, 0.2, 0.01, 0.09).translate(0, 0.62, -0.37), cushion(0.85, 0.44, 0.19, 0.04, 0.07).rotateX(-0.16).translate(-0.44, 0.71, -0.21), cushion(0.85, 0.44, 0.19, 0.04, 0.07).rotateX(-0.16).translate(0.44, 0.71, -0.21),
    cushion(0.21, 0.5, 0.9, 0.012, 0.1).translate(-1.0, 0.43, 0), cushion(0.21, 0.5, 0.9, 0.012, 0.1).translate(1.0, 0.43, 0),
  ], green);
  add(g, "Pillows", [cushion(0.42, 0.42, 0.1, 0.055, 0.035).rotateX(-0.3).rotateY(0.25).translate(-0.62, 0.75, 0.0), cushion(0.38, 0.38, 0.1, 0.05, 0.035).rotateX(-0.32).rotateZ(0.25).translate(0.66, 0.73, 0.0)], red);
  const feet: T.BufferGeometry[] = [];
  for (const x of [-0.92, 0.92]) for (const z of [-0.33, 0.33]) feet.push(board(x, 0.085, z, 0.06, 0.17, 0.06));
  add(g, "Feet", feet, mats.beam);
  g.position.set(0.5, 0, half.z - 0.62); g.rotation.y = Math.PI;
  scene.add(g);
}

function shelf(scene: T.Object3D) {
  const g = new T.Group(), w = 2.3, d = 0.32, h = 2.5, wood: T.BufferGeometry[] = [];
  g.name = "Bookshelf";
  for (const s of [-1, 0, 1]) wood.push(board(s * (w / 2 - 0.02), h / 2, 0, 0.04, h, d));
  const levels = [0.09, 0.56, 1.0, 1.42, 1.84, 2.22];
  for (const y of [...levels, h]) wood.push(board(0, y, 0, w, 0.035, d));
  wood.push(board(0, h / 2, -d / 2 - 0.005, w, h, 0.012), board(0, h + 0.05, 0.01, w + 0.1, 0.06, d + 0.07));
  add(g, "Shelves", wood, mats.beam);
  const books: T.BufferGeometry[] = [], pages: T.BufferGeometry[] = [], bands: T.BufferGeometry[] = [];
  const palette = [0x7a1c1c, 0x1f3b2c, 0x22314f, 0xcdb98f, 0x5a3018, 0x8c6a2a, 0x3b2036, 0xd8cbb0, 0x243f46, 0x96422a];
  for (const y of levels.slice(0, 5)) for (const s of [-1, 1]) {
    let x = s < 0 ? -w / 2 + 0.06 : 0.04;
    const end = x + w / 2 - 0.1 - between(0, 0.3);
    while (x < end) {
      const t = between(0.018, 0.05), tall = between(0.21, 0.32), deep = between(0.15, 0.22), c = new T.Color(palette[Math.floor(rand() * palette.length)]).multiplyScalar(between(0.75, 1.15));
      const lean = rand() < 0.07 ? 0.16 : 0, put = (b: T.BufferGeometry) => b.rotateZ(-lean).translate(x + t / 2 + lean * 0.16, y + 0.018 + tall / 2, 0.13 - deep / 2);
      books.push(tint(put(rounded(t, tall, deep, Math.min(t * 0.3, 0.007), 2)), c.r, c.g, c.b));
      pages.push(put(plain(new T.BoxGeometry(t * 0.72, tall + 0.0015, deep * 0.9).translate(0, 0, -0.004))));
      if (rand() < 0.6) for (const k of [-0.32, 0.3]) bands.push(put(plain(new T.BoxGeometry(t * 0.98, 0.006, 0.004).translate(0, tall * k, deep / 2 - 0.0008))));
      x += t + 0.0015 + lean * 0.35;
    }
  }
  add(g, "Books", books, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, normalMap: maps.velvetNormal }));
  add(g, "Pages", pages, new T.MeshStandardMaterial({ color: 0xe4d7b8, roughness: 0.95 }));
  add(g, "Gilding", bands, mats.gold);
  g.position.set(half.x - 0.2, 0, -1.1); g.rotation.y = -Math.PI / 2;
  scene.add(g);
}

function bow(size: number) {
  const out: T.BufferGeometry[] = [];
  const strip = (pts: T.Vector3[], w: number) => {
    const c = new T.CatmullRomCurve3(pts), n = 28, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = c.getPoint(i / n), t = c.getTangent(i / n), s = t.cross(v(0, 0, 1)).cross(t).length() ? v(0, 0, 1) : v(0, 0, 1);
      for (const k of [-1, 1]) pos.push(p.x, p.y, p.z + s.z * k * w / 2);
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    return plain(g);
  };
  for (const a of [0.5, -0.5]) for (const s of [-1, 1])
    out.push(strip([v(0, 0.005, 0), v(s * size * 0.45, size * 0.42, 0), v(s * size * 0.95, size * 0.4, 0), v(s * size * 0.92, size * 0.08, 0), v(s * size * 0.4, size * 0.02, 0), v(0, 0.005, 0)], size * 0.3).rotateY(a));
  for (const s of [-1, 1]) out.push(strip([v(0, 0.004, 0), v(s * size * 0.6, 0.012, 0), v(s * size * 1.15, 0.004, 0)], size * 0.26).rotateY(s * 0.9));
  out.push(plain(new T.SphereGeometry(size * 0.17, 16, 12).scale(1, 0.8, 1).translate(0, size * 0.1, 0)));
  return out;
}

function presents(scene: T.Object3D) {
  const paper = (c: number) => new T.MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35 });
  const red = paper(0x6d1413), green = paper(0x1b4a37), cream = paper(0xd9b98a);
  const satin = new T.MeshStandardMaterial({ color: 0xc87a2c, roughness: 0.36, metalness: 0.45, side: T.DoubleSide });
  // Placed for the opening view: four in front of the tree and two behind it.
  const list: [number, number, number, number, number, number, T.Material][] = [
    [0.44, 0.49, 0.345, 0.222, 0.34, 0.0, green], [-0.372, 0.455, 0.262, 0.2, 0.26, 0.0, cream], [0.7, 0.215, 0.262, 0.295, 0.27, 0.0, red], [-0.585, 0.14, 0.33, 0.265, 0.32, 0.0, red],
    [-0.31, -0.62, 0.27, 0.22, 0.26, 0.0, green], [0.26, -0.82, 0.32, 0.25, 0.3, 0.0, red],
  ];
  for (const [x, z, w, h, d, turn, m] of list) {
    const g = new T.Group(), lid = h * 0.24, ribbon = satin, s = 0.035 + w * 0.02;
    g.name = "Present";
    add(g, "Box", [rounded(w, h - lid * 0.7, d, 0.005, 2).translate(0, (h - lid * 0.7) / 2, 0), rounded(w + 0.018, lid, d + 0.018, 0.006, 2).translate(0, h - lid / 2, 0)], m);
    const o = 0.0026;
    add(g, "Ribbon", [
      rounded(s, h - lid + o, d + 2 * o, 0.0012, 1).translate(0, (h - lid) / 2, 0), rounded(w + 2 * o, h - lid + o, s, 0.0012, 1).translate(0, (h - lid) / 2, 0),
      rounded(s, lid + 2 * o, d + 0.018 + 2 * o, 0.0012, 1).translate(0, h - lid / 2, 0), rounded(w + 0.018 + 2 * o, lid + 2 * o, s, 0.0012, 1).translate(0, h - lid / 2, 0), ...bow(w * 0.27).map(b => b.translate(0, h + o, 0)),
    ], ribbon);
    g.position.set(x, 0.021, z); g.rotation.y = turn;
    scene.add(g);
  }
}

/** Cards that have fallen on the rug. */
export function cards(scene: T.Object3D) {
  const g = [[0.52, -0.87, 0.2], [0.645, -0.816, 0.1], [0.77, -0.686, -0.05], [-0.647, -0.915, -0.15], [-0.77, -0.79, 0.12]].map(([x, z, turn]) => rounded(0.066, 0.003, 0.046, 0.001, 1).rotateY(turn).translate(x, 0.0135, z));
  add(scene, "Cards", g, paper);
}

export const candles: T.Vector3[] = [];
function mantel(scene: T.Object3D) {
  const y = 1.205, z = hearth.z + 0.1, wax: T.BufferGeometry[] = [], flame: T.BufferGeometry[] = [], wick: T.BufferGeometry[] = [];
  for (const [dx, h, r] of [[-0.8, 0.15, 0.034], [-0.54, 0.15, 0.034], [-0.27, 0.15, 0.034], [0.27, 0.15, 0.034], [0.54, 0.15, 0.034], [0.8, 0.15, 0.034]]) {
    const x = hearth.x + dx, dz = z;
    wax.push(plain(new T.LatheGeometry([[r * 1.02, 0], [r, 0.004], [r, h - 0.006], [r * 0.92, h], [r * 0.7, h - 0.006], [0, h - 0.008]].map(([a, b]) => new T.Vector2(a, b)), 28).translate(x, y, dz)));
    wick.push(plain(new T.CylinderGeometry(0.0012, 0.0012, 0.016, 6).translate(x, y + h + 0.004, dz)));
    flame.push(plain(new T.SphereGeometry(0.017, 18, 16).scale(1, 1.9, 1).translate(x, y + h + 0.036, dz)));
    candles.push(v(x, y + h + 0.04, dz));
  }
  add(scene, "Candles", wax, mats.wax); add(scene, "Wicks", wick, mats.iron);
  add(scene, "Candle flames", flame, new T.MeshBasicMaterial({ color: new T.Color(1, 0.55, 0.2).multiplyScalar(7) })).castShadow = false;
  wreath(scene, v(hearth.x - 0.06, 1.86, hearth.z + 0.05), 0.37);
}

export type Kind = "ball" | "bell" | "letter";
const loop = () => plain(new T.TorusGeometry(0.011, 0.0018, 8, 20).translate(0, 0.012, 0));
const parts = {
  ball: () => [new T.SphereGeometry(0.0575, 48, 32).translate(0, -0.071, 0), [plain(new T.CylinderGeometry(0.0135, 0.0145, 0.017, 24).translate(0, -0.008, 0)), loop()]],
  bell: () => [
    [plain(new T.LatheGeometry([[0, -0.012], [0.026, -0.03], [0.029, -0.054], [0.037, -0.076], [0.047, -0.09], [0.052, -0.093], [0.053, -0.088], [0.042, -0.076], [0.034, -0.056], [0.031, -0.032], [0.027, -0.014], [0.016, -0.004], [0, -0.002]].map(([a, b]) => new T.Vector2(a, b)), 48)), plain(new T.SphereGeometry(0.0125, 18, 12).translate(0, -0.095, 0)), plain(new T.CylinderGeometry(0.002, 0.002, 0.075, 6).translate(0, -0.05, 0))], [loop()],
  ],
};
const glass = [0xd0141d, 0xd0141d, 0xe09a3c, 0x17613f].map(c => new T.MeshPhysicalMaterial({ color: c, metalness: 0.55, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03 }));
const paper = new T.MeshStandardMaterial({ color: 0xe8cf9f, roughness: 0.8 }), fold = new T.MeshStandardMaterial({ color: 0xdcbd87, roughness: 0.82 });
const seal = new T.MeshPhysicalMaterial({ color: 0x95080f, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25 });

export function ornament(kind: Kind, n = 0) {
  const g = new T.Group();
  g.name = kind;
  if (kind === "letter") {
    const flap = new T.Shape([new T.Vector2(-0.064, 0.042), new T.Vector2(0.064, 0.042), new T.Vector2(0, -0.012)]);
    add(g, "Envelope", rounded(0.13, 0.088, 0.005, 0.0018, 2).translate(0, -0.075, 0), paper);
    add(g, "Flap", new T.ExtrudeGeometry(flap, { depth: 0.0008, bevelThickness: 0.0006, bevelSize: 0.0012, bevelSegments: 2 }).translate(0, -0.074, 0.0029), fold);
    const drip = new T.Shape(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, r = 0.0145 + 0.0016 * Math.sin(a * 5) + 0.001 * Math.sin(a * 3 + 1); return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
    add(g, "Wax", [plain(new T.ExtrudeGeometry(drip, { depth: 0.002, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 4 })), plain(new T.TorusGeometry(0.0095, 0.0011, 8, 28).translate(0, 0, 0.0042)), plain(new T.OctahedronGeometry(0.0052, 0).scale(1, 1.2, 0.5).translate(0, 0, 0.0042))].map(p => p.translate(0, -0.082, 0.0045)), seal);
    add(g, "Cord", [loop(), plain(new T.CylinderGeometry(0.0012, 0.0012, 0.035, 6).translate(0, -0.017, 0))], mats.gold);
  } else {
    const [body, cap] = parts[kind]();
    add(g, kind, body as T.BufferGeometry, kind === "bell" ? mats.copper : glass[n % glass.length]);
    add(g, "Cap", cap as T.BufferGeometry, mats.gold);
  }
  const line = plain(new T.CylinderGeometry(0.0009, 0.0009, 0.05, 5).translate(0, 0.047, 0));
  add(g, "Thread", line, mats.gold);
  return g;
}
/** Hang something on the outline of the tree, facing outwards. */
export function hang(g: T.Object3D, angle: number, y: number) {
  const r = reach(y - 0.05) * 0.88 + 0.05;
  g.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  g.rotation.set(0, Math.PI / 2 - angle, 0);
  g.scale.setScalar(g.name === "bell" ? 1.25 : 1);
}

export function lantern(scene: T.Object3D, at: T.Vector3) {
  const g = new T.Group(), metal: T.BufferGeometry[] = [];
  g.name = "Lantern";
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; metal.push(plain(new T.CylinderGeometry(0.006, 0.006, 0.3, 8).translate(Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13))); }
  for (const y of [-0.15, 0.15]) metal.push(plain(new T.TorusGeometry(0.13, 0.009, 10, 40).rotateX(Math.PI / 2).translate(0, y, 0)));
  metal.push(plain(new T.ConeGeometry(0.17, 0.1, 32, 1, true).translate(0, 0.205, 0)), plain(new T.CylinderGeometry(0.006, 0.006, half.h - at.y - 0.25, 8).translate(0, 0.25 + (half.h - at.y - 0.25) / 2, 0)));
  add(g, "Lantern", metal, mats.brass);
  add(g, "Lantern glass", new T.SphereGeometry(0.075, 32, 20), new T.MeshBasicMaterial({ color: new T.Color(1, 0.7, 0.4).multiplyScalar(7) })).castShadow = false;
  g.position.copy(at);
  scene.add(g);
}

function star(scene: T.Object3D) {
  const shape = new T.Shape(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.066 : 0.134; return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
  const facets = new T.ExtrudeGeometry(shape, { depth: 0.024, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3 }).translate(0, 0, -0.012);
  const m = new T.MeshStandardMaterial({ color: 0xffcf96, metalness: 0.35, roughness: 0.36, emissive: 0xffa35a, emissiveIntensity: 0.3 });
  add(scene, "Star", facets, m).position.set(0, 2.296, 0);
}

export function furnish(scene: T.Object3D, set: T.Object3D) {
  sofa(scene); shelf(scene); mantel(scene); presents(set); star(set); cards(scene);
  const hung: T.Group[] = [];
  const put = (kind: Kind, angle: number, y: number, n = 0) => { const g = ornament(kind, n); hang(g, angle, y); set.add(g); hung.push(g); return g; };
  put("ball", 1.47, 1.1); put("bell", 1.98, 0.82); put("letter", 0.93, 0.55).rotation.z = 0.4;
  for (let i = 0; i < 6; i++) put((["ball", "bell", "ball", "letter"] as const)[i % 4], 4.05 + i * 0.27, 0.55 + ((i * 0.618) % 1) * 1.1, i);
  return { hung, put };
}
