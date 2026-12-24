// The cabin itself: boards, beams, the stone fireplace, the window and what lies outside it.
import * as T from "three/webgpu";
import { Fn, cameraPosition, color, dot, float, floor, fract, mix, mx_noise_float, positionLocal, positionWorld, sin, smoothstep, time, uniform, uv, vec2, vec3, vec4 } from "three/tsl";
import { add, between, board, fabric, maps, mats, noise, plain, planks, rand, smooth, stone, tint, v } from "./kit.ts";
import { aim, foliage } from "./tree.ts";

export const half = { x: 4.4, z: 4.2, h: 3.4 };
export const pane = { x0: 0.845, x1: 2.92, y0: 0.4, y1: 2.6 };
export const hearth = { x: -1.66, z: -half.z + 0.52 };
export const fire = uniform(1);

export function cabin(scene: T.Object3D) {
  const room = new T.Group();
  room.name = "Cabin";
  scene.add(room);
  const rows = half.h / 0.2, all = (w: number) => () => [[-w, w]] as [number, number][];
  const back = planks(rows, 0.2, 0.05, 40, r => {
    const y = (r + 0.5) * 0.2;
    return y > pane.y0 && y < pane.y1 ? [[-half.x, pane.x0], [pane.x1, half.x]] : [[-half.x, half.x]];
  });
  add(room, "Back wall", back.translate(0, 0, -half.z - 0.025), mats.wall);
  add(room, "Front wall", planks(rows, 0.2, 0.05, 2.6, all(half.x)).translate(0, 0, half.z + 0.025), mats.wall);
  for (const s of [-1, 1]) add(room, "Side wall", planks(rows, 0.2, 0.05, 2.6, all(half.z)).rotateY(Math.PI / 2).translate(s * (half.x + 0.025), 0, 0), mats.wall);
  add(room, "Ceiling", planks(42, 0.2, 0.04, 3, all(half.x)).translate(0, -half.z, 0).rotateX(Math.PI / 2).translate(0, half.h + 0.02, 0), mats.wall);
  add(room, "Floor", planks(60, 0.14, 0.04, 40, all(half.x), 0.3).translate(0, -half.z, 0).rotateX(Math.PI / 2).translate(0, -0.02, 0), mats.floor);
  // A closed shell behind the boards: no light comes in except through the window.
  const shell: T.BufferGeometry[] = [], slab = (x: number, y: number, z: number, w: number, h: number, d: number) => shell.push(new T.BoxGeometry(w, h, d).translate(x, y, z));
  const zb = -half.z - 0.13, X = half.x, H = half.h;
  slab((-X - 0.3 + pane.x0) / 2, H / 2, zb, pane.x0 + X + 0.3, H + 0.6, 0.15);
  slab((X + 0.3 + pane.x1) / 2, H / 2, zb, X + 0.3 - pane.x1, H + 0.6, 0.15);
  slab((pane.x0 + pane.x1) / 2, (pane.y0 - 0.3) / 2, zb, pane.x1 - pane.x0, pane.y0 + 0.3, 0.15);
  slab((pane.x0 + pane.x1) / 2, (pane.y1 + H + 0.3) / 2, zb, pane.x1 - pane.x0, H + 0.3 - pane.y1, 0.15);
  slab(0, H / 2, half.z + 0.13, 2 * X + 0.6, H + 0.6, 0.15);
  for (const s of [-1, 1]) slab(s * (X + 0.13), H / 2, 0, 0.15, H + 0.6, 2 * half.z + 0.5);
  slab(0, H + 0.13, 0, 2 * X + 0.6, 0.15, 2 * half.z + 0.5);
  slab(0, -0.13, 0, 2 * X + 0.6, 0.15, 2 * half.z + 0.5);
  add(room, "Shell", shell, mats.mortar);

  const beams: T.BufferGeometry[] = [];
  for (const z of [-2.6, 0, 2.6]) beams.push(board(0, half.h - 0.13, z, 2 * X, 0.24, 0.2, 1.3, 0.018, 0.1));
  beams.push(board(0, 2.81, -half.z + 0.08, 2 * X, 0.19, 0.17, 1.3, 0.018, 0.1));
  for (const x of [-X + 0.09, 0, X - 0.09]) beams.push(board(x, H / 2, -half.z + 0.05, 0.15, H, 0.18, 1.3, 0.018, 0.1));
  for (const x of [-X + 0.09, X - 0.09]) beams.push(board(x, H / 2, half.z - 0.07, 0.19, H, 0.18, 1.3, 0.018, 0.1));
  beams.push(board(0, 0.08, half.z - 0.02, 2 * X, 0.16, 0.04), board(0.3 + X / 2, 0.08, -half.z + 0.02, X - 0.6, 0.16, 0.04));
  for (const s of [-1, 1]) beams.push(board(s * (X - 0.02), 0.08, 0, 0.04, 0.16, 2 * half.z));
  add(room, "Beams", beams, mats.beam);
  windowFrame(room);
  fireplace(room);
  door(room);
  return room;
}

function windowFrame(room: T.Object3D) {
  const { x0, x1, y0, y1 } = pane, z = -half.z, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0;
  const g = [
    board(cx, y1 + 0.05, z + 0.03, w + 0.28, 0.13, 0.1), board(cx, y0 + 0.045, z + 0.06, w + 0.24, 0.09, 0.2),
    board(cx, y0 - 0.12, z + 0.03, w + 0.2, 0.11, 0.05), board(x0 - 0.05, cy, z + 0.03, 0.12, h, 0.1), board(x1 + 0.05, cy, z + 0.03, 0.12, h, 0.1),
    board(cx, cy, z - 0.07, 0.055, h, 0.06), board(cx, 1.235, z - 0.07, w, 0.055, 0.055), board(cx, 1.92, z - 0.07, w, 0.055, 0.055),
  ];
  add(room, "Window frame", g, mats.beam);
  const glass = new T.MeshStandardMaterial({ color: 0xa9c4e6, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false });
  glass.userData.threeRTThinReflection = true;
  const sheet = add(room, "Window glass", new T.PlaneGeometry(w, h).translate(cx, cy, z - 0.07), glass);
  sheet.castShadow = sheet.receiveShadow = false;
  const ledge = new T.PlaneGeometry(w - 0.02, 1, 160, 14), q = ledge.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const t = q.getY(i) + 0.5, x = q.getX(i), high = 0.075 + 0.03 * noise(x * 2.3, 0.5, 0.5) + 0.012 * noise(x * 9, 2.5, 0.5) + 0.05 * Math.max(0, Math.abs(x / w) * 2 - 0.8) * 3;
    q.setXYZ(i, x, Math.sin(Math.PI * Math.min(1, t * 0.62)) * high, 0.02 - t * 0.17);
  }
  ledge.computeVertexNormals();
  add(room, "Snow on the sill", ledge.translate(cx, y0 + 0.04, z - 0.1), new T.MeshStandardMaterial({ color: 0xe6edf8, roughness: 0.9, side: T.DoubleSide }));
  add(room, "Curtain rod", new T.BoxGeometry(w + 0.96, 0.034, 0.034).translate(cx, y1 - 0.02, z + 0.2), mats.brass);
  const velvet = fabric(0x5f1420, 0.85, maps.velvetNormal, 0.7);
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(0.47, 2.44, 120, 40), p = g.attributes.position, uvs = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 0.47 + 0.5, t = 0.5 - p.getY(i) / 2.44, pinch = 1 - 0.1 * Math.sin(Math.PI * t);
      p.setX(i, (u - 0.5) * 0.47 * pinch + 0.01 * Math.sin(t * 7 + u * 20));
      p.setZ(i, (0.035 + 0.024 * t) * Math.sin(u * Math.PI * 2 * 7 + 0.5 * Math.sin(t * 4 + s)) + 0.012 * Math.sin(u * 31 + t * 3));
      uvs.setXY(i, u * 2.6, t * 5);
    }
    g.computeVertexNormals();
    add(room, "Curtain", g.translate(cx + s * (w / 2 + 0.2), y1 - 0.045 - 1.22, z + 0.2), velvet);
  }
}

function fireplace(room: T.Object3D) {
  const { x, z } = hearth, width = 1.68, open = { w: 0.98, h: 0.97 }, deep = 0.52;
  const blocks: T.BufferGeometry[] = [], front = z;
  let y = 0;
  for (let row = 0; y < half.h - 0.02; row++) {
    const h = Math.min(between(0.23, 0.28), half.h - y), top = y + h;
    const spans: [number, number][] = y < open.h - 0.03 ? [[-width / 2, -open.w / 2], [open.w / 2, width / 2]] : [[-width / 2, width / 2]];
    for (const [a, b] of spans) for (let at = a; at < b - 0.01;) {
      let w = between(0.24, 0.36);
      if (b - at - w < 0.2) w = b - at;
      const d = 0.2 + between(-0.012, 0.03);
      blocks.push(stone(x + at + w / 2, y + h / 2, front - 0.1 + (d - 0.2) / 2, w - 0.012, h - 0.012, d));
      at += w;
    }
    for (const s of [-1, 1]) blocks.push(stone(x + s * (width / 2 - 0.09), y + h / 2, front - 0.42, 0.2, h - 0.012, 0.42));
    y = top;
  }
  // Hearth slab and the lining of the opening.
  for (let i = 0; i < 5; i++) blocks.push(stone(x - 0.8 + i * 0.4, 0.075, front + 0.17, 0.39, 0.16, 0.42));
  add(room, "Chimney stones", blocks, mats.rock);
  const core = [
    new T.BoxGeometry(width - 0.05, half.h - open.h, deep - 0.06).translate(x, (half.h + open.h) / 2, front - deep / 2 - 0.02),
    new T.BoxGeometry((width - open.w) / 2 - 0.03, open.h, deep - 0.06).translate(x - (width + open.w) / 4, open.h / 2, front - deep / 2 - 0.02),
    new T.BoxGeometry((width - open.w) / 2 - 0.03, open.h, deep - 0.06).translate(x + (width + open.w) / 4, open.h / 2, front - deep / 2 - 0.02),
  ];
  add(room, "Chimney core", core, mats.mortar);
  const soot = new T.MeshStandardMaterial({ color: 0x3a2f2a, map: maps.rockColor, normalMap: maps.rockNormal, roughness: 1 });
  add(room, "Firebox", [
    new T.BoxGeometry(open.w, open.h, 0.04).translate(x, open.h / 2, front - deep + 0.03), new T.BoxGeometry(open.w, 0.06, deep).translate(x, 0.03, front - deep / 2),
  ], soot);
  add(room, "Mantel", [board(x, 1.1, front + 0.08, width + 0.4, 0.21, 0.36, 1.3, 0.02, 0.05)], mats.beam);
  add(room, "Mantel trim", board(x, 0.97, front + 0.075, width + 0.34, 0.05, 0.3), mats.brass);

  const logs: T.BufferGeometry[] = [], bed: T.BufferGeometry[] = [];
  for (const [lx, ly, lz, r, a, b] of [[0, 0.15, -0.3, 0.06, 0.12, 0], [-0.04, 0.14, -0.16, 0.052, -0.18, 0.02], [0.05, 0.255, -0.23, 0.05, 0.5, 0.12]])
    logs.push(plain(new T.CylinderGeometry(r, r * 1.08, 0.66, 14, 6).rotateZ(Math.PI / 2 + b).rotateY(a).translate(x + lx, ly, front + lz)));
  const char = new T.MeshStandardNodeMaterial({ color: 0x33211a, roughness: 1, normalMap: maps.barkNormal, map: maps.barkColor });
  const hot = mx_noise_float(positionLocal.mul(23).add(vec3(0, time.mul(0.12), 0))).mul(0.5).add(0.5);
  char.emissiveNode = vec3(1, 0.17, 0.02).mul(smoothstep(0.52, 0.85, hot)).mul(fire).mul(6);
  add(room, "Logs", logs, char);
  for (let i = 0; i < 90; i++) bed.push(plain(new T.IcosahedronGeometry(between(0.012, 0.035), 0).rotateX(rand() * 3).translate(x + between(-0.36, 0.36), 0.075 + rand() * 0.02, front + between(-0.42, -0.06))));
  const ember = new T.MeshStandardNodeMaterial({ color: 0x1b1210, roughness: 1 });
  ember.emissiveNode = vec3(1, 0.16, 0.015).mul(smoothstep(0.3, 0.9, mx_noise_float(positionLocal.mul(31).add(vec3(0, time.mul(0.3), 0))).mul(0.5).add(0.5))).mul(fire).mul(10);
  add(room, "Embers", bed, ember);
  for (let i = 0; i < 6; i++) {
    const flame = new T.MeshBasicNodeMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    flame.colorNode = tongue(float(i * 7.3), i);
    flame.userData.threeRTEffect = true;
    const tall = [0.5, 0.62, 0.46, 0.4, 0.52, 0.36][i], card = new T.PlaneGeometry(tall * 0.72, tall).translate(0, tall / 2, 0);
    const mesh = add(room, "Flame", card, flame);
    mesh.position.set(x + [-0.17, 0.02, 0.2, -0.3, 0.1, 0.32][i], 0.14, front - 0.2 - [0.02, 0.1, 0.05, 0.12, -0.02, 0.1][i]);
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.userData.threeRTEffect = true;
    flames.push(mesh);
  }
}
export const flames: T.Mesh[] = [];
const tongue = (seed: T.Node<"float">, i: number) => Fn(() => {
  const p = uv(), t = time.mul(1.25 + i * 0.07).add(seed);
  const wave = mx_noise_float(vec3(p.x.mul(2.2), p.y.mul(2.1).sub(t.mul(1.5)), seed)).mul(0.34).mul(p.y.add(0.12));
  const x = p.x.sub(0.5).add(wave).abs();
  const lick = mx_noise_float(vec3(p.x.mul(5), p.y.mul(3.4).sub(t.mul(2.3)), seed.add(4))).mul(0.17);
  const width = p.y.oneMinus().max(0).pow(0.75).mul(0.3).mul(smoothstep(0, 0.16, p.y).mul(0.45).add(0.55));
  const body = smoothstep(width, width.mul(0.25), x.add(lick.mul(p.y))).mul(smoothstep(0.98, 0.55, p.y));
  const heat = body.mul(p.y.oneMinus().mul(0.75).add(0.35));
  return vec4(mix(vec3(1, 0.13, 0.012), vec3(1, 0.56, 0.16), heat).mul(heat.pow(1.4)).mul(5.5).mul(fire), 1);
})();

function door(room: T.Object3D) {
  const x = -half.x + 0.04, z = 1.35, g: T.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) g.push(board(x, 1.06, z - 0.42 + i * 0.168, 0.05, 2.1, 0.165, 1.2, 0.008, 0.12));
  for (const y of [0.45, 1.7]) g.push(board(x + 0.035, y, z, 0.03, 0.14, 1));
  g.push(board(x + 0.02, 2.2, z, 0.09, 0.16, 1.32), board(x + 0.02, 1.08, z - 0.58, 0.09, 2.16, 0.13), board(x + 0.02, 1.08, z + 0.58, 0.09, 2.16, 0.13));
  add(room, "Door", g, mats.beam);
  add(room, "Door knob", new T.SphereGeometry(0.032, 24, 16).translate(x + 0.09, 1.05, z - 0.4), mats.brass);
  wreath(room, v(x + 0.09, 1.55, z), 0.17, Math.PI / 2);
  // Pictures of somewhere warmer.
  for (const [pz, w, h, c] of [[-0.55, 0.62, 0.46, 0xc88a4a], [-1.45, 0.42, 0.56, 0x4d6f78], [-2.2, 0.52, 0.4, 0x7a3f36]] as const) {
    add(room, "Picture frame", [board(x + 0.01, 1.7 + h / 2, pz, 0.04, 0.045, w + 0.05), board(x + 0.01, 1.7 - h / 2, pz, 0.04, 0.045, w + 0.05), board(x + 0.01, 1.7, pz - w / 2, 0.04, h, 0.045), board(x + 0.01, 1.7, pz + w / 2, 0.04, h, 0.045)], mats.beam);
    const art = new T.MeshStandardNodeMaterial({ roughness: 0.6 }), p = uv();
    const hills = smoothstep(0.004, -0.004, p.y.sub(sin(p.x.mul(7).add(pz)).mul(0.07).add(0.36))), near = smoothstep(0.004, -0.004, p.y.sub(sin(p.x.mul(4).add(pz * 3)).mul(0.06).add(0.2)));
    art.colorNode = mix(mix(mix(color(0xf0d9ae), color(c), p.y), color(c).mul(0.5), hills), color(c).mul(0.2), near);
    add(room, "Picture", new T.PlaneGeometry(w, h).rotateY(Math.PI / 2).translate(x, 1.7, pz), art);
  }
}

export function wreath(room: T.Object3D, at: T.Vector3, r: number, turn = 0) {
  const g = new T.Group(), poses: T.Matrix4[] = [], berries: T.BufferGeometry[] = [], n = Math.round(r * 1150);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, d = v(-Math.sin(a), Math.cos(a), 0), out = v(Math.cos(a), Math.sin(a), 0), k = (i % 3) - 1;
    poses.push(aim(out.clone().multiplyScalar(r + k * r * 0.17).add(v(0, 0, 0.02 + rand() * 0.04)), d.clone().addScaledVector(out, k * 0.55 + between(-0.15, 0.15)).add(v(0, 0, between(0, 0.3))), 0.3 + r * 0.42, between(-0.9, 0.9)));
  }
  foliage(g, "Wreath", poses, 1.05);
  for (let i = 0; i < 11; i++) {
    const a = between(0, 6.28), q = r + between(-0.035, 0.035);
    for (let k = 0; k < 3; k++) berries.push(plain(new T.SphereGeometry(0.012 + r * 0.05, 18, 12).translate(Math.cos(a) * q + between(-0.02, 0.02), Math.sin(a) * q + between(-0.02, 0.02), 0.075 + between(0, 0.02))));
  }
  const beads = Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + 0.5, q = r * 1.02; return plain(new T.SphereGeometry(r * 0.075, 18, 12).translate(Math.cos(a) * q, Math.sin(a) * q, 0.09)); });
  add(g, "Beads", beads, mats.gold);
  add(g, "Berries", berries, new T.MeshPhysicalMaterial({ color: 0xb01018, roughness: 0.22, clearcoat: 0.6 }));
  g.position.copy(at); g.rotation.y = turn;
  room.add(g);
}

export function rug(room: T.Object3D) {
  const cloth = new T.MeshStandardNodeMaterial({ roughness: 1, normalMap: maps.knitNormal, normalScale: new T.Vector2(1.4, 1.4) });
  const p = positionLocal.xz, r = p.length(), ring = (at: number, w: number) => smoothstep(w, w * 0.6, r.sub(at).abs());
  const wool = mx_noise_float(vec3(p.mul(150), 0)).mul(0.14).add(mx_noise_float(vec3(p.mul(4), 3)).mul(0.1)).add(0.95);
  cloth.colorNode = mix(color(0x8d5663), color(0xc9c2a8), ring(1.97, 0.011)).mul(wool);
  const g = new T.LatheGeometry([[2.055, 0], [2.06, 0.006], [2.05, 0.016], [2.01, 0.02], [1.2, 0.02], [0.6, 0.021], [0, 0.02]].map(([x, y]) => new T.Vector2(x, y)), 128);
  const q = g.attributes.position, uvs = g.attributes.uv;
  for (let i = 0; i < q.count; i++) uvs.setXY(i, q.getX(i) * 3, q.getZ(i) * 3);
  add(room, "Rug", g, cloth);
}

const hash = Fn(([p]: [T.Node<"vec2">]) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)));
export function outside(scene: T.Object3D) {
  const yard = new T.Group();
  yard.name = "Snowy night";
  scene.add(yard);
  const sky = new T.MeshBasicNodeMaterial({ side: T.BackSide, fog: false }), d = positionLocal.normalize();
  const cell = vec2(d.x.atan(d.z.negate()).mul(46), d.y.mul(60)), pick = hash(floor(cell));
  const star = smoothstep(0.09, 0, fract(cell).sub(0.5).length()).mul(smoothstep(0.93, 1, pick)).mul(smoothstep(0.02, 0.25, d.y));
  const moonAt = v(0.36, 0.17, -1).normalize(), away = d.sub(vec3(moonAt)).length();
  const moon = smoothstep(0.019, 0.0178, away).mul(mx_noise_float(d.mul(95)).mul(0.18).add(0.9));
  sky.colorNode = mix(vec3(0.045, 0.17, 0.47), vec3(0.012, 0.06, 0.24), smoothstep(-0.02, 0.45, d.y))
    .add(vec3(0.06, 0.1, 0.18).mul(away.mul(-6).exp())).add(vec3(0.8, 0.88, 1).mul(star).mul(1.5)).add(vec3(1.9, 1.8, 1.55).mul(moon));
  const dome = add(yard, "Sky", new T.SphereGeometry(60, 48, 24), sky);
  dome.castShadow = dome.receiveShadow = false;
  dome.userData.threeRTComposite = true;

  // Wind-blown snow. The grid is fine beside the house and coarse at the trees.
  const lift = (x: number, z: number) => {
    const far = Math.max(0, -z - 13), drift = noise(x * 0.23 + 3, 0.5, z * 0.4), ridge = 1 - Math.abs(noise(x * 0.55 + z * 0.3, 7.5, z * 0.95));
    const bank = Math.min(1, Math.max(0, (-z - 7) / 13));
    return -0.34 + 0.72 * bank * bank * (3 - 2 * bank) + 0.2 * drift + 0.13 * ridge * ridge + 0.035 * noise(x * 2.1, 3.5, z * 3.4) + 0.012 * noise(x * 6.5, 9.5, z * 10) + far * 0.035 + far * 0.05 * Math.max(0, noise(x * 0.07, 1.5, z * 0.06));
  };
  const nx = 300, nz = 210, ground = new T.PlaneGeometry(1, 1, nx, nz), p = ground.attributes.position, uvs = ground.attributes.uv;
  for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) {
    const s = (k / nx) * 2 - 1, x = 2 + 7 * s + 33 * s ** 5, z = -half.z - 0.2 - 9 * ((nz - j) / nz) - 42 * ((nz - j) / nz) ** 4;
    p.setXYZ(i, x, lift(x, z), z); uvs.setXY(i, x / 1.3, z / 1.3);
  }
  const turn = ground.index!.array as Uint16Array | Uint32Array;
  for (let i = 0; i < turn.length; i += 3) { const t = turn[i]; turn[i] = turn[i + 1]; turn[i + 1] = t; }
  ground.computeVertexNormals();
  if (ground.attributes.normal.getY(0) < 0) { for (let i = 0; i < turn.length; i += 3) { const t = turn[i]; turn[i] = turn[i + 1]; turn[i + 1] = t; } ground.computeVertexNormals(); }
  const powder = new T.MeshStandardNodeMaterial({ color: 0xdfe8f6, roughness: 0.92, normalMap: maps.snowNormal, normalScale: new T.Vector2(0.35, 0.35) });
  // Single crystals catch the moon, close to the window only.
  const grid = positionWorld.xz.mul(90), crystal = hash(floor(grid)), away2 = positionWorld.sub(cameraPosition).length();
  powder.emissiveNode = vec3(0.75, 0.88, 1).mul(smoothstep(0.9965, 1, crystal)).mul(smoothstep(0.45, 0.1, fract(grid).sub(0.5).length())).mul(smoothstep(11, 4, away2)).mul(1.3);
  add(yard, "Snowfield", ground, powder);

  // Pines: drooping boughs with a ragged edge, and rounded loads of snow lying on them.
  const sheet = (out: number[], rows: number[][][]) => { for (let i = 1; i < rows.length; i++) for (let k = 1; k < rows[i].length; k++) out.push(...rows[i - 1][k - 1], ...rows[i][k - 1], ...rows[i - 1][k], ...rows[i - 1][k], ...rows[i][k - 1], ...rows[i][k]); };
  const forest = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide });
  const surface = (from: number[]) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(from, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((from.length / 3) * 2), 2)); return smooth(g); };
  // `fine` is 1 for the front row; the trees behind it, a few pixels per bough, take a coarser model.
  const pine = (whorls: number, fine: number) => {
    const pos: number[] = [], shade: number[] = [], load: number[] = [], steps = fine ? 9 : 5, lumps = fine ? 5 : 3, across = fine ? [-1, -0.7, 0, 0.7, 1] : [-1, 0, 1];
    for (let k = 0; k < whorls; k++) {
      const f = k / whorls, y = 0.4 + 4.5 * f ** 0.95, reach = 1.3 * (1 - f) ** 0.8 + 0.06, n = Math.round(fine ? 6 + 11 * (1 - f) : 5 + 6 * (1 - f));
      for (let i = 0; i < n; i++) {
        const a = ((i + rand() * 0.6) / n) * Math.PI * 2 + k * 1.3, l = reach * between(0.7, 1.12), w = (0.045 + l * 0.13) * (fine ? 1.08 : 1.6), c = Math.cos(a), q = Math.sin(a), sag = between(0.32, 0.62), at = y + between(-0.07, 0.07);
        const place = (t: number, side: number, up: number) => { const along = l * t; return [c * along - q * side, at - l * sag * t ** 1.5 + up, q * along + c * side]; };
        const width = (t: number) => w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.8;
        const bough: number[][][] = [];
        for (let j = 0; j <= steps; j++) { const t = j / steps, e = j % 2 ? 1.35 : 0.6; bough.push((fine ? [-e, -0.4, 0.4, e] : [-e, 0, e]).map(s => place(t, s * width(t), -0.55 * Math.abs(s) * width(t) - (Math.abs(s) > 0.5 ? rand() * 0.07 : 0)))); }
        const before = pos.length;
        sheet(pos, bough);
        const g = between(0.7, 1.2);
        for (let j = before; j < pos.length; j += 3) shade.push(0.012 * g, 0.04 * g, 0.036 * g);
        // Two or three separate clumps, each with its own outline.
        for (let from = between(0.05, 0.25); from < 0.85 && rand() < 0.9;) {
          const to = Math.min(0.98, from + between(0.2, 0.42)), fat = between(0.5, 1), lean = between(-0.25, 0.25), mound: number[][][] = [];
          for (let j = 0; j <= lumps; j++) {
            const u = j / lumps, t = from + (to - from) * u, round = Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, u))) ** 0.5, wide = width(t) * fat * round * between(0.75, 1.15);
            mound.push(across.map(s => place(t, (s + lean) * wide, -0.5 * Math.abs(s) * wide + (0.02 + 0.04 * fat) * round * (1 - s * s) - (Math.abs(s) === 1 ? 0.01 : 0))));
          }
          sheet(load, mound);
          from = to + between(0.01, 0.1);
        }
      }
    }
    const boughs = surface(pos);
    boughs.setAttribute("color", new T.Float32BufferAttribute(shade, 3));
    const one = add(yard, "Pine", [boughs, tint(surface(load), 0.72, 0.79, 0.9), tint(new T.CylinderGeometry(0.004, 0.1, 5, 7).toNonIndexed(), 0.03, 0.02, 0.018).translate(0, 2.4, 0)], forest);
    yard.remove(one);
    return one.geometry;
  };
  const spots: T.Matrix4[] = [], front = 26;
  for (let i = 0; i < 84; i++) {
    const z = -half.z - 17 - (i / 84) ** 1.3 * 28, x = between(-15, 24) * (1 + i / 110), s = between(0.6, 1.05) * (1 + i / 200);
    spots.push(new T.Matrix4().makeRotationY(rand() * 6).scale(v(s, s * between(0.95, 1.3), s)).setPosition(x, lift(x, z) - 0.25, z));
  }
  for (const [name, geometry, list] of [["Pines", pine(28, 1), spots.slice(0, front)], ["Far pines", pine(20, 0), spots.slice(front)]] as const) {
    const trees = new T.InstancedMesh(geometry, forest, list.length);
    list.forEach((m, i) => trees.setMatrixAt(i, m));
    trees.name = name; trees.castShadow = trees.receiveShadow = true;
    yard.add(trees);
  }

  // Falling snow: soft discs of many sizes. Each drifts on its own path, and gusts carry them all.
  const count = 1700, disc = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const edge = uv().sub(0.5).length().mul(2);
  disc.colorNode = vec3(0.66, 0.78, 1);
  disc.opacityNode = smoothstep(1, 0.15, edge).mul(0.85);
  const flakes = new T.InstancedMesh(new T.PlaneGeometry(1, 1), disc, count);
  flakes.name = "Snowfall"; flakes.castShadow = false; flakes.frustumCulled = false;
  flakes.userData.threeRTComposite = true;
  const start = Array.from({ length: count }, () => {
    const far = 0.35 + 15 * rand() ** 1.6;
    return { x: rand(), y: rand() * 6, far, size: between(0.011, 0.027) * (1 + far * 0.05), fall: between(0.38, 0.8), w: rand() * 6.28, r: between(0.04, 0.16), f: between(0.5, 1.5) };
  });
  const m = new T.Matrix4();
  yard.add(flakes);
  return (t: number) => {
    const gust = 0.35 * t + 0.5 * Math.sin(t * 0.23) + 0.2 * Math.sin(t * 0.61 + 1);
    start.forEach((f, i) => {
      const y = (((f.y - t * f.fall) % 6) + 6) % 6 - 0.4, span = 5 + f.far * 1.5;
      const x = 1.9 - span / 2 + ((((f.x * span + gust * (0.7 + f.r)) % span) + span) % span);
      flakes.setMatrixAt(i, m.makeScale(f.size, f.size, 1).setPosition(x + f.r * Math.sin(t * f.f + f.w), y, -half.z - f.far + f.r * Math.cos(t * f.f * 0.8 + f.w)));
    });
    flakes.instanceMatrix.needsUpdate = true;
  };
}
/** The same sky as an environment. Traced light only receives it through the window. */
export function skyLight() {
  const w = 64, h = 32, data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const up = Math.sin(((y + 0.5) / h - 0.5) * Math.PI), t = T.MathUtils.smoothstep(up, -0.02, 0.6);
    data.set(up < -0.02 ? [0.06, 0.09, 0.16, 1] : [T.MathUtils.lerp(0.045, 0.008, t), T.MathUtils.lerp(0.12, 0.024, t), T.MathUtils.lerp(0.3, 0.09, t), 1], (y * w + x) * 4);
  }
  const map = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
