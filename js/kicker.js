// The strikers: four fruit-and-veg footballers, how they look and how they kick.
// main.js tells the kicker where the ball is and when to run; this file poses it.
import * as THREE from 'three';
import { BALL_R } from './physics.js';

/** The squad. `id` is what gets saved; `emoji` and `name` are shown on the picker. */
export const KICKERS = [
  { id: 'kale', name: 'Harry Kale', emoji: '🥬', limb: 0x1f5c26, boot: 0xff8a1f },
  { id: 'carrot', name: 'Bukayo Sak-arrot', emoji: '🥕', limb: 0xb5521a, boot: 0x3aa0ff },
  { id: 'strawberry', name: 'Jude Berry-ham', emoji: '🍓', limb: 0x9c1c2a, boot: 0xffffff },
  { id: 'lemon', name: 'Lemon Yamal', emoji: '🍋', limb: 0xc79a00, boot: 0xff5fa2 },
];

export const RUNUP_TIME = 0.8;   // seconds from the start of the run to the boot meeting the ball

const HIP = 0.4;                 // height of the hips: the legs hang from here
const LEG = 0.3;
const HIP_X = 0.14;              // each hip is this far from the middle
const STAND_BACK = 1.7, STAND_LEFT = 0.75; // where the kicker waits, measured from the ball
const PLANT_BACK = 0.38;         // how far behind the ball the hips are when the boot connects

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (lo, hi, v) => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };

function seeded(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

const phong = (color, shininess = 40) => new THREE.MeshPhongMaterial({ color, shininess });
const matte = (color, flat = false) => new THREE.MeshLambertMaterial({ color, flatShading: flat });

/** A shape spun around the up axis from a side outline of [radius, height] points. */
function lathe(profile, material) {
  return new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32), material);
}

/** How wide a lathe outline is at height y. */
function radiusAt(profile, y) {
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
    if (y >= y0 && y <= y1) return lerp(r0, r1, (y - y0) / (y1 - y0 || 1));
  }
  return 0;
}

/** Eyes and a smile on the front (+z) of a body. `z` is how far out the surface is. */
function addFace(group, y, z, k = 1) {
  const white = phong(0xffffff, 90);
  const ink = new THREE.MeshBasicMaterial({ color: 0x18280f });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.105 * k, 16, 12), white);
    eye.position.set(side * 0.13 * k, y, z - 0.03 * k);
    group.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05 * k, 12, 10), ink);
    pupil.position.set(side * 0.13 * k, y, z + 0.06 * k);
    group.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.16 * k, 0.04 * k, 0.04 * k), ink);
    brow.position.set(side * 0.135 * k, y + 0.15 * k, z);
    brow.rotation.z = -side * 0.3; // inner ends down: determined
    group.add(brow);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.1 * k, 0.025 * k, 8, 20, Math.PI), ink);
  mouth.position.set(0, y - 0.15 * k, z + 0.01 * k);
  mouth.rotation.z = Math.PI;
  group.add(mouth);
}

/** A flat pointed leaf lying along +z, hinged at its base. */
function leaf(material, length, width) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), material);
  m.scale.set(width, 0.035, length);
  m.position.z = length / 2;
  const hinge = new THREE.Group();
  hinge.add(m);
  return hinge;
}

// ---------------------------------------------------------------- the four bodies
// Each builder returns a group whose origin is at the hips, facing +z.

function kaleBody() {
  const g = new THREE.Group();
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.34, 14), matte(0xe3f2bd));
  stalk.position.y = 0.1;
  g.add(stalk);
  const RX = 0.33, RY = 0.43, MID = 0.56;   // a tall leafy bunch rather than a ball
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), phong(0x2c6b40, 15));
  core.scale.set(RX, RY, RX);
  core.position.y = MID;
  g.add(core);
  // curly leaf edges: lots of thin crinkled flakes all over, except where the face goes
  const greens = [matte(0x2a6a40, true), matte(0x3a8552, true), matte(0x1f5334, true), matte(0x4c9a62, true)];
  const flake = new THREE.IcosahedronGeometry(1, 1);
  const rnd = seeded(5);
  for (let i = 0; i < 130; i++) {
    const up = rnd() * 2.1 - 0.7;           // angle above the middle of the bunch
    const around = rnd() * Math.PI * 2;
    const front = Math.abs(around - Math.PI / 2) < 0.9;
    if (front && up > -0.45 && up < 0.5) continue;
    const out = 1.04 + rnd() * 0.16;
    const b = new THREE.Mesh(flake, greens[i % greens.length]);
    b.position.set(Math.cos(around) * Math.cos(up) * RX * out, MID + Math.sin(up) * RY * out, Math.sin(around) * Math.cos(up) * RX * out);
    const size = 0.08 + rnd() * 0.07;
    b.scale.set(size, size * 0.4, size * 1.2);
    b.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    g.add(b);
  }
  addFace(g, 0.56, 0.32);
  return g;
}

function carrotBody() {
  const g = new THREE.Group();
  const outline = [[0.02, -0.08], [0.17, 0], [0.27, 0.3], [0.34, 0.62], [0.35, 0.82], [0.29, 0.95], [0.14, 1.02], [0, 1.03]];
  g.add(lathe(outline, phong(0xff8420, 50)));
  const groove = matte(0xd9620f);
  for (const [y, tilt] of [[0.18, 0.1], [0.4, -0.08], [0.86, 0.06]]) { // the little creases a carrot has
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(outline, y) - 0.004, 0.012, 6, 28, Math.PI * 1.1), groove);
    ring.rotation.set(Math.PI / 2, tilt, 0);
    ring.rotation.z = 2.2 + y * 3;      // start each crease somewhere round the back
    ring.position.y = y;
    g.add(ring);
  }
  const green = matte(0x3fae3a);
  const rnd = seeded(9);
  for (let i = 0; i < 9; i++) {         // feathery top
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34 + rnd() * 0.2, 7), green);
    const pivot = new THREE.Group();
    frond.position.y = 0.2;
    pivot.add(frond);
    pivot.position.y = 1.0;
    pivot.rotation.set((rnd() - 0.5) * 1.1, 0, (rnd() - 0.5) * 1.1);
    g.add(pivot);
  }
  addFace(g, 0.66, 0.33, 0.95);
  return g;
}

function strawberryBody() {
  const g = new THREE.Group();
  const outline = [[0.02, -0.06], [0.2, 0.06], [0.34, 0.3], [0.41, 0.55], [0.39, 0.74], [0.28, 0.88], [0.12, 0.94], [0, 0.95]];
  g.add(lathe(outline, phong(0xe8283c, 70)));
  const seedMat = matte(0xffe27a);
  const seedGeo = new THREE.SphereGeometry(0.022, 6, 5);
  const rnd = seeded(3);
  for (let i = 0; i < 80; i++) {
    const y = 0.05 + rnd() * 0.78;
    const around = rnd() * Math.PI * 2;
    const front = Math.abs(around - Math.PI / 2) < 0.8;
    if (front && y > 0.3 && y < 0.8) continue;
    const r = radiusAt(outline, y);
    const s = new THREE.Mesh(seedGeo, seedMat);
    s.position.set(Math.cos(around) * r, y, Math.sin(around) * r);
    s.scale.y = 1.5;
    g.add(s);
  }
  const green = matte(0x3fae3a);
  for (let i = 0; i < 7; i++) {         // the leafy collar on top
    const l = leaf(green, 0.3, 0.16);
    l.position.y = 0.93;
    l.rotation.order = 'YXZ';
    l.rotation.y = (i / 7) * Math.PI * 2;
    l.rotation.x = 0.45;
    g.add(l);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.14, 8), green);
  stem.position.y = 1.0;
  g.add(stem);
  addFace(g, 0.56, 0.38);
  return g;
}

function lemonBody() {
  const g = new THREE.Group();
  const yellow = phong(0xffe033, 60);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.37, 28, 20), yellow);
  body.scale.y = 1.2;
  body.position.y = 0.48;
  g.add(body);
  const nubGeo = new THREE.SphereGeometry(0.11, 14, 10);
  for (const [y, s] of [[0.93, 1], [0.04, 0.8]]) { // the pointy bits at each end
    const nub = new THREE.Mesh(nubGeo, yellow);
    nub.position.y = y;
    nub.scale.set(s, 1.1 * s, s);
    g.add(nub);
  }
  const rnd = seeded(21);
  const poreMat = matte(0xe9c41c);
  const poreGeo = new THREE.SphereGeometry(0.014, 5, 4);
  for (let i = 0; i < 60; i++) {        // dimples in the peel
    const up = (rnd() - 0.5) * 2.6, around = rnd() * Math.PI * 2;
    if (Math.abs(around - Math.PI / 2) < 0.8 && Math.abs(up) < 0.7) continue;
    const p = new THREE.Mesh(poreGeo, poreMat);
    p.position.set(Math.cos(around) * Math.cos(up) * 0.37, 0.48 + Math.sin(up) * 0.444, Math.sin(around) * Math.cos(up) * 0.37);
    g.add(p);
  }
  const l = leaf(matte(0x3fae3a), 0.3, 0.16);
  l.position.y = 1.02;
  l.rotation.order = 'YXZ';
  l.rotation.y = -2.3;
  l.rotation.x = -0.5;
  g.add(l);
  addFace(g, 0.54, 0.35);
  return g;
}

const BODIES = { kale: kaleBody, carrot: carrotBody, strawberry: strawberryBody, lemon: lemonBody };

/** Put arms, legs and boots on a body. Returns the joints the animation turns. */
function buildRig(info) {
  const group = new THREE.Group();
  const torso = new THREE.Group();   // leans from the hips
  torso.position.y = HIP;
  torso.add(BODIES[info.id]());
  group.add(torso);

  const limbMat = matte(info.limb);
  const handMat = phong(0xffffff, 40);
  const sockMat = matte(0xffffff);
  const bootMat = phong(info.boot, 60);
  const arms = [], legs = [];
  for (const side of [-1, 1]) {      // -1 is the kicker's right, +1 its left
    const arm = new THREE.Group();
    arm.position.set(side * 0.36, 0.5, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), limbMat);
    upper.position.y = -0.17;
    arm.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), handMat);
    hand.position.y = -0.36;
    arm.add(hand);
    arm.userData.side = side;
    torso.add(arm);
    arms.push(arm);

    const leg = new THREE.Group();
    leg.position.set(side * HIP_X, HIP + 0.04, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, LEG, 10), sockMat);
    shin.position.y = -LEG / 2 - 0.04;
    leg.add(shin);
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), bootMat);
    boot.position.set(0, -LEG - 0.06, 0.06);
    boot.scale.set(1.05, 0.75, 1.8);
    leg.add(boot);
    group.add(leg);
    legs.push(leg);
  }
  return { group, torso, arms, legs, right: { arm: arms[0], leg: legs[0] }, left: { arm: arms[1], leg: legs[1] } };
}

// ---------------------------------------------------------------- the kicker

export class Kicker {
  constructor(scene) {
    this.root = new THREE.Group();
    this.rigs = {};
    for (const info of KICKERS) {
      const rig = buildRig(info);
      rig.group.visible = false;
      this.root.add(rig.group);
      this.rigs[info.id] = rig;
    }
    this.root.visible = false;
    scene.add(this.root);

    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 24),
      new THREE.MeshBasicMaterial({ color: 0x0b3d12, transparent: true, opacity: 0.35, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.visible = false;
    scene.add(this.shadow);

    this.mode = 'hidden';
    this.t = 0;            // seconds in the current mode ('kick' counts up to 0 at the moment of contact)
    this.pos = { x: 0, z: 0 };
    this.setCharacter(KICKERS[0].id);
  }

  setCharacter(id) {
    this.id = this.rigs[id] ? id : KICKERS[0].id;
    for (const [key, rig] of Object.entries(this.rigs)) rig.group.visible = key === this.id;
    this.rig = this.rigs[this.id];
    this.picked = 0;       // restarts the little "pick me" jump on the picker screen
  }

  hide() { this.mode = 'hidden'; this.root.visible = false; this.shadow.visible = false; }

  /** Stand on the pitch facing the camera, for the picker screen. */
  showcase(x, z) {
    this.mode = 'showcase'; this.t = 0; this.picked = 0;
    this.pos = { x, z };
    this.heading = 0;
  }

  /** Line up for a free kick from `spot`, with `dir` pointing at the goal. */
  ready(spot, dir) {
    this.mode = 'ready'; this.t = 0;
    const left = { x: dir.z, z: -dir.x };
    this.dir = dir;
    this.wait = {
      x: spot.x - dir.x * STAND_BACK + left.x * STAND_LEFT,
      z: spot.z - dir.z * STAND_BACK + left.z * STAND_LEFT,
    };
    // hips end up just behind the ball and a touch left of it, so the right boot swings through it
    this.plant = {
      x: spot.x - dir.x * PLANT_BACK + left.x * HIP_X,
      z: spot.z - dir.z * PLANT_BACK + left.z * HIP_X,
    };
    this.runHeading = Math.atan2(this.plant.x - this.wait.x, this.plant.z - this.wait.z);
    this.kickHeading = Math.atan2(dir.x, dir.z);
    this.pos = { ...this.wait };
    this.heading = this.runHeading;
  }

  /** Start the run-up. The boot meets the ball RUNUP_TIME seconds from now. */
  run() { this.mode = 'kick'; this.t = -RUNUP_TIME; }

  /** The kick is decided: jump for joy or slump. */
  react(goal) { this.mode = goal ? 'cheer' : 'slump'; this.t = 0; }

  /** Advance the animation and copy the pose onto the model. Call once per frame. */
  update(dt, time) {
    if (this.mode === 'hidden') return;
    this.t += dt;
    this.picked += dt;
    const t = this.t;

    // The pose, filled in below: swing angles are radians, positive = forward.
    let hop = 0, lean = 0, twist = 0;
    let legR = 0, legL = 0, armR = 0, armL = 0, raiseR = 0.12, raiseL = 0.12;

    if (this.mode === 'showcase') {
      const jump = this.picked < 0.5 ? Math.sin((this.picked / 0.5) * Math.PI) * 0.45 : 0;
      hop = Math.abs(Math.sin(time * 4)) * 0.06 + jump;
      twist = Math.sin(time * 1.3) * 0.35;
      raiseL = 2.5 + Math.sin(time * 9) * 0.3;        // waving
      raiseR = this.picked < 0.5 ? 2.5 : 0.25;
      legR = jump * 1.2; legL = -jump * 0.8;
    } else if (this.mode === 'ready') {
      // bouncing on its toes, itching to go
      hop = Math.abs(Math.sin(time * 5)) * 0.05;
      lean = 0.1;
      legR = Math.sin(time * 5) * 0.12; legL = -legR;
      armR = -legR * 2; armL = -legL * 2;
    } else if (this.mode === 'kick') {
      const runEnd = -0.14;                           // the left foot plants here
      const go = smooth(-RUNUP_TIME, runEnd, t);
      const along = go * go * 0.35 + go * 0.65;       // sets off gently, arrives quickly
      this.pos.x = lerp(this.wait.x, this.plant.x, along);
      this.pos.z = lerp(this.wait.z, this.plant.z, along);
      let turn = this.kickHeading - this.runHeading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      this.heading = this.runHeading + turn * smooth(-0.4, 0.05, t);

      const running = 1 - smooth(-0.3, runEnd, t);    // fades out as the kick takes over
      const stride = Math.sin((t + RUNUP_TIME) * 17);
      const kicking = smooth(-0.3, -0.16, t) * (1 - smooth(0.3, 0.6, t));
      // the kicking leg: wound back, then whipped through the ball and up
      let swing;
      if (t < -0.1) swing = lerp(0, -1.25, smooth(-0.3, -0.1, t));
      else if (t < 0.1) swing = lerp(-1.25, 1.5, smooth(-0.1, 0.1, t));
      else swing = lerp(1.5, 0, smooth(0.2, 0.6, t));
      legR = stride * 0.9 * running + swing * kicking;
      legL = -stride * 0.9 * running + 0.12 * kicking;
      armR = -stride * 1.1 * running - swing * 0.5 * kicking;
      armL = stride * 1.1 * running + swing * 0.4 * kicking;
      raiseL = 0.12 + 1.1 * kicking;                  // left arm out for balance
      raiseR = 0.12 + 0.5 * kicking;
      hop = Math.abs(stride) * 0.09 * running + Math.sin(smooth(0, 0.45, t) * Math.PI) * 0.12;
      lean = 0.28 * running + lerp(-0.3, 0.22, smooth(-0.1, 0.2, t)) * kicking;
    } else if (this.mode === 'cheer') {
      hop = Math.abs(Math.sin(t * 8)) * 0.4;
      raiseR = raiseL = lerp(0.12, 2.7, smooth(0, 0.2, t)) + Math.sin(t * 16) * 0.15;
      twist = Math.sin(t * 8) * 0.25;
      legR = Math.sin(t * 16) * 0.5; legL = -legR;
      lean = -0.1;
    } else if (this.mode === 'slump') {
      const droop = smooth(0, 0.5, t);
      lean = 0.42 * droop;
      twist = Math.sin(t * 9) * 0.22 * droop;         // shaking its head
      armR = armL = 0.35 * droop;
      raiseR = raiseL = 0.05;
    }

    const rig = this.rig;
    this.root.visible = true;
    this.root.position.set(this.pos.x, hop, this.pos.z);
    this.root.rotation.y = this.heading + twist;
    rig.torso.rotation.x = lean;
    rig.right.leg.rotation.x = -legR;
    rig.left.leg.rotation.x = -legL;
    rig.right.arm.rotation.x = -armR;
    rig.left.arm.rotation.x = -armL;
    rig.right.arm.rotation.z = -raiseR;
    rig.left.arm.rotation.z = raiseL;

    this.shadow.visible = true;
    this.shadow.position.set(this.pos.x, 0.018, this.pos.z);
    const s = clamp(1 - hop * 0.6, 0.6, 1);
    this.shadow.scale.set(s, s, s);
  }
}

/** Where the ball sits beside the kicker on the picker screen. */
export const showcaseBall = (x, z) => ({ x: x + 0.5, y: BALL_R, z: z + 0.25 });
