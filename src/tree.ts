// A fir made of needles. Three twigs are modelled; every other one is an instance of them, so a million triangles
// cost the ray scene three small acceleration structures.
import * as T from "three/webgpu";
import { add, between, mats, plain, rand, v } from "./kit.ts";

export const tip = 2.14;
/** Outline of the tree: its radius at a height. */
export const reach = (y: number) => 0.8 * T.MathUtils.clamp(1 - (y - 0.38) / 1.93, 0, 1);

function twig() {
  const pos: number[] = [], nor: number[] = [], up = v(0, 1, 0);
  const shoot = (from: T.Vector3, dir: T.Vector3, length: number) => {
    const side = dir.clone().cross(up).normalize(), lift = side.clone().cross(dir).normalize();
    for (let s = 0.004; s < length; s += 0.004) {
      const fade = Math.min(1, (length - s) / 0.03 + 0.35), bend = -0.5 * s * s;
      const at = from.clone().addScaledVector(dir, s).addScaledVector(up, bend);
      for (const row of [-1, 1, 0]) {
        const spread = row * between(0.75, 1.05), rise = row ? between(0.05, 0.4) : between(0.6, 1);
        const n = side.clone().multiplyScalar(spread).addScaledVector(lift, rise).addScaledVector(dir, between(0.45, 0.85)).normalize();
        const flat = n.clone().cross(lift).normalize().multiplyScalar(0.0017);
        const end = at.clone().addScaledVector(n, between(0.013, 0.02) * fade);
        const a = at.clone().add(flat), b = at.clone().sub(flat);
        pos.push(...a.toArray(), ...b.toArray(), ...end.toArray());
        const f = lift.clone().addScaledVector(side, row * 0.55).normalize().toArray();
        nor.push(...f, ...f, ...f);
      }
    }
  };
  const main = 0.27;
  shoot(v(0, 0, 0), v(1, 0, 0), main);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const t = (i + between(0.6, 1)) / 7.6, a = s * between(0.65, 0.9);
    shoot(v(main * t, -0.5 * (main * t) ** 2, 0), v(Math.cos(a), between(-0.42, 0.34), Math.sin(a)).normalize(), 0.135 * (1 - t * 0.72) * between(0.85, 1.1));
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  return g;
}
const twigs = [twig(), twig(), twig()];
const needles = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, side: T.DoubleSide });

/** Twigs at the given poses, with small differences in green. */
export function foliage(parent: T.Object3D, name: string, poses: T.Matrix4[], dark = 1) {
  twigs.forEach((g, k) => {
    const mine = poses.filter((_, i) => i % 3 === k), mesh = new T.InstancedMesh(g, needles, mine.length);
    mine.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, new T.Color().setHSL(between(0.29, 0.4), between(0.34, 0.52), between(0.07, 0.14) * dark));
    });
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  });
}
export function aim(at: T.Vector3, dir: T.Vector3, size: number, roll = 0) {
  const x = dir.clone().normalize(), z = x.clone().cross(v(0, 1, 0)).normalize(), y = z.clone().cross(x);
  return new T.Matrix4().makeBasis(x, y, z).multiply(new T.Matrix4().makeRotationX(roll)).scale(v(size, size, size)).setPosition(at);
}

export function fir(scene: T.Object3D) {
  const group = new T.Group();
  group.name = "Fir";
  scene.add(group);
  const poses: T.Matrix4[] = [], wood: T.BufferGeometry[] = [];
  const count = 200;
  for (let i = 0; i < count; i++) {
    const f = (i + rand()) / count, y = 0.5 + (tip - 0.6) * f ** 1.08, a = i * 2.39996 + between(-0.25, 0.25);
    const long = Math.max(0.05, reach(y) * between(0.74, 1.06) - 0.1), rise = T.MathUtils.lerp(-0.12, 0.7, f ** 1.6);
    const out = v(Math.cos(a), 0, Math.sin(a));
    const at = (t: number) => out.clone().multiplyScalar(long * t).add(v(0, y + long * (rise * t - 0.32 * t * (1 - t)), 0));
    const curve = new T.CatmullRomCurve3([at(0), at(0.35), at(0.7), at(1)]);
    wood.push(plain(new T.TubeGeometry(curve, 5, 0.004 + long * 0.0065, 5)));
    const n = Math.max(3, Math.round(long / 0.042));
    for (let k = 0; k < n; k++) {
      const t = 0.2 + 0.8 * ((k + rand() * 0.5) / n), dir = curve.getTangent(Math.min(t, 1));
      const side = dir.clone().cross(v(0, 1, 0)).normalize();
      if (k < n - 1) dir.addScaledVector(side, (k % 2 ? 1 : -1) * between(0.5, 1.1)).addScaledVector(v(0, 1, 0), between(-0.5, 0.42));
      poses.push(aim(curve.getPoint(Math.min(t, 1)), dir, between(0.68, 1.02) * (0.52 + 0.45 * Math.min(1, long * 1.25)), between(-0.9, 0.9)));
    }
  }
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    poses.push(aim(v(0, tip - 0.2 + k * 0.012, 0), v(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), 0.5));
  }
  foliage(group, "Needles", poses);
  add(group, "Branches", wood, mats.bark);
  const trunk = new T.CylinderGeometry(0.012, 0.06, tip - 0.06, 24, 16);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), flare = 1 + 0.55 * Math.max(0, 1 - (y + tip / 2) / 0.22) ** 2;
    p.setX(i, p.getX(i) * flare); p.setZ(i, p.getZ(i) * flare);
  }
  trunk.computeVertexNormals();
  add(group, "Trunk", trunk, mats.bark).position.y = tip / 2 - 0.02;
  return { group, twigs: poses.length };
}

/** The string of lamps: nineteen to a turn, ending in front of the trunk. */
export function garland(scene: T.Object3D) {
  const at = (turn: number) => {
    const y = Math.min(2.11, 1.955 - 0.3016 * turn), a = Math.PI / 2 + turn * 2 * Math.PI, r = 0.107 + Math.max(0, 2 - y) * 0.384;
    return v(Math.cos(a) * r, y, Math.sin(a) * r);
  };
  const count = Math.round(5.55 * 19) + 1, lamps = Array.from({ length: count }, (_, i) => at(-0.55 + i / 19));
  const curve = new T.CurvePath<T.Vector3>(), wire: T.BufferGeometry[] = [];
  for (let i = 1; i < count; i++) {
    const a = lamps[i - 1], b = lamps[i], mid = a.clone().add(b).multiplyScalar(0.5).add(v(0, -0.006, 0));
    curve.add(new T.LineCurve3(a, b));
    wire.push(plain(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 5, 0.0022, 5)));
  }
  add(scene, "Lamp wire", wire, mats.gold);
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.0175, 18, 12), new T.MeshBasicMaterial(), count);
  bulbs.name = "Lamps";
  lamps.forEach((p, i) => { bulbs.setMatrixAt(i, new T.Matrix4().setPosition(p)); bulbs.setColorAt(i, new T.Color(1, 1, 1)); });
  bulbs.castShadow = false;
  scene.add(bulbs);
  // Neighbouring lamps share one light each, just outside the needles.
  const lights = Array.from({ length: 6 }, (_, i) => {
    const p = curve.getPointAt((i + 0.5) / 6), light = new T.PointLight(0xffffff, 1, 9, 2);
    light.position.set(p.x, 0, p.z).multiplyScalar(1 + 0.26 / Math.hypot(p.x, p.z)).setY(p.y);
    light.castShadow = true;
    light.userData.radius = 0.07;
    scene.add(light);
    return light;
  });
  return { bulbs, lights, count };
}
