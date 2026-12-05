// The stadium: sky, sun, clouds, striped pitch and the goal with its net.
// The stands and the crowd of pickles are in crowd.js.
import * as THREE from 'three';
import { GOAL } from './physics.js';
import { buildCrowd } from './crowd.js';

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSky() {
  return canvasTexture(16, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1f7bff');
    grad.addColorStop(0.5, '#6cc8ff');
    grad.addColorStop(1, '#d6f5ff');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

// Pitch texture covers x -32..32 and z -14..50 at 32 pixels per metre.
// It carries the big picture: mowing bands, patchy colour, worn spots and the
// painted lines. The individual blades come from makeBladeTexture below.
function makePitchTexture() {
  const PPM = 32, SIZE = 2048;
  const X = (x) => (x + 32) * PPM, Z = (z) => (z + 14) * PPM;
  return canvasTexture(SIZE, SIZE, (g) => {
    // mowing bands across the pitch, each one shaded so its edges are soft
    for (let z = -14, i = 0; z < 50; z += 4, i++) {
      const grad = g.createLinearGradient(0, Z(z), 0, Z(z + 4));
      const [edge, mid] = i % 2 ? ['#3d9a38', '#3a9436'] : ['#4dad40', '#52b444'];
      grad.addColorStop(0, edge); grad.addColorStop(0.5, mid); grad.addColorStop(1, edge);
      g.fillStyle = grad;
      g.fillRect(0, Z(z), SIZE, 4 * PPM);
    }
    // fainter bands the other way, for the criss-cross a mower leaves
    for (let x = -32, i = 0; x < 32; x += 4, i++) {
      g.fillStyle = i % 2 ? 'rgba(20,70,20,0.10)' : 'rgba(190,235,130,0.07)';
      g.fillRect(X(x), 0, 4 * PPM, SIZE);
    }
    // uneven growth: soft lighter, darker and drier blotches
    const blotch = (px, pz, r, rgb, alpha) => {
      const grad = g.createRadialGradient(px, pz, 0, px, pz, r);
      grad.addColorStop(0, `rgba(${rgb},${alpha})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.fillRect(px - r, pz - r, r * 2, r * 2);
    };
    const tints = ['24,78,26', '150,205,95', '120,150,60'];
    for (let i = 0; i < 420; i++) {
      blotch(Math.random() * SIZE, Math.random() * SIZE, (0.8 + Math.random() * 3.5) * PPM,
        tints[i % tints.length], 0.05 + Math.random() * 0.09);
    }
    // worn, scuffed turf where the keeper stands
    for (let i = 0; i < 40; i++) {
      blotch(X((Math.random() - 0.5) * 6), Z(0.2 + Math.random() * 2.2), (0.4 + Math.random() * 0.9) * PPM, '146,128,72', 0.10);
    }

    g.strokeStyle = 'rgba(255,255,255,0.88)';
    g.lineWidth = 0.12 * PPM;
    g.strokeRect(X(-30), Z(0), 60 * PPM, 60 * PPM);                                     // goal line and touchlines
    g.strokeRect(X(-20.16), Z(0), 40.32 * PPM, 16.5 * PPM);                             // penalty box
    g.strokeRect(X(-9.16), Z(0), 18.32 * PPM, 5.5 * PPM);                               // six-yard box
    const a = Math.acos(5.5 / 9.15);
    g.beginPath(); g.arc(X(0), Z(11), 9.15 * PPM, Math.PI / 2 - a, Math.PI / 2 + a); g.stroke(); // the D
  });
}

// A patch of ground far outside the pitch: plain grass with the same blotchy growth.
function makeRoughTexture() {
  const t = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3c9438';
    g.fillRect(0, 0, w, h);
    const tints = ['24,78,26', '150,205,95', '120,150,60'];
    for (let i = 0; i < 60; i++) {
      const px = Math.random() * w, pz = Math.random() * h, r = 12 + Math.random() * 40;
      for (const ox of [-w, 0, w]) for (const oz of [-h, 0, h]) {   // repeat over the edges so it tiles
        const grad = g.createRadialGradient(px + ox, pz + oz, 0, px + ox, pz + oz, r);
        grad.addColorStop(0, `rgba(${tints[i % 3]},0.12)`);
        grad.addColorStop(1, `rgba(${tints[i % 3]},0)`);
        g.fillStyle = grad;
        g.fillRect(px + ox - r, pz + oz - r, r * 2, r * 2);
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const BLADE_TILE = 4; // metres of ground one copy of the blade texture covers

// Close-up grass: thousands of little blades seen from above, in a tile that
// repeats seamlessly. It is drawn around mid-grey because it multiplies the
// colour underneath (grey leaves it alone, lighter and darker blades shade it).
function makeBladeTexture() {
  const SIZE = 1024;
  const t = canvasTexture(SIZE, SIZE, (g) => {
    g.fillStyle = 'rgb(118,122,112)';
    g.fillRect(0, 0, SIZE, SIZE);
    g.lineCap = 'round';
    const stroke = (x, y, dx, dy, bend) => {
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + dx / 2 + bend * dy, y + dy / 2 - bend * dx, x + dx, y + dy);
      g.stroke();
    };
    for (let i = 0; i < 26000; i++) {
      const x = Math.random() * SIZE, y = Math.random() * SIZE;
      // blades mostly lean one way, like mown grass, with plenty of strays
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * (Math.random() < 0.8 ? 1.3 : 6.28);
      const len = 7 + Math.random() * 20;
      const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
      const bend = (Math.random() - 0.5) * 0.5;
      const v = Math.random();
      const shade = v < 0.45
        ? [60 + Math.random() * 40, 74 + Math.random() * 40, 58 + Math.random() * 36]      // shadowed
        : v < 0.9
          ? [150 + Math.random() * 50, 160 + Math.random() * 50, 118 + Math.random() * 40] // sunlit
          : [196 + Math.random() * 40, 200 + Math.random() * 40, 120 + Math.random() * 30]; // dry tip
      g.strokeStyle = `rgba(${shade[0] | 0},${shade[1] | 0},${shade[2] | 0},${0.5 + Math.random() * 0.4})`;
      g.lineWidth = 1 + Math.random() * 1.6;
      for (const ox of [-SIZE, 0, SIZE]) for (const oy of [-SIZE, 0, SIZE]) {
        const cx = x + ox, cy = y + oy;
        if (cx > -32 && cx < SIZE + 32 && cy > -32 && cy < SIZE + 32) stroke(cx, cy, dx, dy, bend);
      }
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Multiply a material's colour by the blade texture, repeated `repeats` times across its map. */
function addGrassBlades(material, bladeTex, repeats) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bladeMap = { value: bladeTex };
    shader.uniforms.bladeRepeat = { value: repeats };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D bladeMap;\nuniform float bladeRepeat;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D( bladeMap, vMapUv * bladeRepeat ).rgb * 2.0;');
  };
}

function makeNetTexture() {
  const t = canvasTexture(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 5;
    g.strokeRect(0, 0, 64, 64);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeAdTexture() {
  const words = ['🥒 PICKLE POWER!', '⚽ KICK IT!', '🥒 KIND OF A BIG DILL', '⭐ GO GO GOAL!', '🥒 DILL WITH IT!', '⚽ BEND IT!'];
  const colors = ['#ff5fa2', '#3aa0ff', '#ffd93b', '#9b6bff', '#ff8a1f', '#2fe0d0'];
  return canvasTexture(4096, 128, (g, w, h) => {
    const pw = w / words.length;
    words.forEach((word, i) => {
      g.fillStyle = colors[i];
      g.fillRect(i * pw, 0, pw, h);
      g.fillStyle = '#1d2460';
      g.font = 'bold 64px "Fredoka", "Arial Rounded MT Bold", Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(word, i * pw + pw / 2, h / 2 + 4);
    });
  });
}

function buildGoal(scene) {
  const goal = new THREE.Group();
  const white = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 80 });
  const postGeo = new THREE.CylinderGeometry(GOAL.postR, GOAL.postR, GOAL.height, 16);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, white);
    post.position.set(side * GOAL.halfW, GOAL.height / 2, 0);
    goal.add(post);
    // back stanchion
    const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, GOAL.height, 8), white);
    stay.position.set(side * GOAL.halfW, GOAL.height / 2, -GOAL.depth);
    goal.add(stay);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, GOAL.depth, 8), white);
    top.rotation.x = Math.PI / 2;
    top.position.set(side * GOAL.halfW, GOAL.height, -GOAL.depth / 2);
    goal.add(top);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(GOAL.postR, GOAL.postR, GOAL.halfW * 2 + GOAL.postR * 2, 16), white);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, GOAL.height, 0);
  goal.add(bar);
  const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, GOAL.halfW * 2, 8), white);
  backBar.rotation.z = Math.PI / 2;
  backBar.position.set(0, GOAL.height, -GOAL.depth);
  goal.add(backBar);

  const netTex = makeNetTexture();
  const netPanel = (w, h) => {
    const tex = netTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(w / 0.22, h / 0.22);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  };
  const back = netPanel(GOAL.halfW * 2, GOAL.height);
  back.position.set(0, GOAL.height / 2, -GOAL.depth);
  goal.add(back);
  const roof = netPanel(GOAL.halfW * 2, GOAL.depth);
  roof.rotation.x = Math.PI / 2;
  roof.position.set(0, GOAL.height, -GOAL.depth / 2);
  goal.add(roof);
  for (const side of [-1, 1]) {
    const sideNet = netPanel(GOAL.depth, GOAL.height);
    sideNet.rotation.y = Math.PI / 2;
    sideNet.position.set(side * GOAL.halfW, GOAL.height / 2, -GOAL.depth / 2);
    goal.add(sideNet);
  }
  scene.add(goal);
  return { back };
}

function buildClouds(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const puffs = 4 + ((Math.random() * 3) | 0);
    for (let p = 0; p < puffs; p++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(2 + Math.random() * 1.8, 12, 10), mat);
      s.position.set((p - puffs / 2) * 2.6, Math.random() * 1.2, Math.random() * 1.5);
      s.scale.y = 0.7;
      g.add(s);
    }
    g.position.set(-90 + i * 22 + Math.random() * 8, 20 + Math.random() * 16, -70 - Math.random() * 30);
    g.userData.speed = 0.4 + Math.random() * 0.5;
    scene.add(g);
    clouds.push(g);
  }
  return clouds;
}

export function createStadium(scene, renderer) {
  scene.background = makeSky();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x7fcf6a, 2.2));
  const sun = new THREE.DirectionalLight(0xfff4d6, 2.4);
  sun.position.set(-12, 22, 18);
  scene.add(sun);

  const sunBall = new THREE.Mesh(new THREE.CircleGeometry(7, 40), new THREE.MeshBasicMaterial({ color: 0xffe84d }));
  sunBall.position.set(-48, 46, -110);
  scene.add(sunBall);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(10, 40), new THREE.MeshBasicMaterial({ color: 0xfff6a8, transparent: true, opacity: 0.45 }));
  glow.position.set(-48, 46, -110.5);
  scene.add(glow);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const bladeTex = makeBladeTexture();
  bladeTex.anisotropy = maxAniso;

  const OUTER = 600, ROUGH_TILE = 40;
  const roughTex = makeRoughTexture();
  roughTex.repeat.set(OUTER / ROUGH_TILE, OUTER / ROUGH_TILE);
  const outerMat = new THREE.MeshLambertMaterial({ map: roughTex });
  addGrassBlades(outerMat, bladeTex, ROUGH_TILE / BLADE_TILE);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(OUTER, OUTER), outerMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.02;
  scene.add(outer);

  const pitchTex = makePitchTexture();
  pitchTex.anisotropy = maxAniso;
  const pitchMat = new THREE.MeshLambertMaterial({ map: pitchTex });
  addGrassBlades(pitchMat, bladeTex, 64 / BLADE_TILE);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(0, 0, 18);
  scene.add(pitch);

  // the painted spot the ball is placed on; it moves to wherever each free kick is taken
  const spot = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 24),
    new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false })
  );
  spot.rotation.x = -Math.PI / 2;
  scene.add(spot);

  const adTex = makeAdTexture();
  adTex.anisotropy = maxAniso;
  const ads = new THREE.Mesh(new THREE.PlaneGeometry(62, 1.5), new THREE.MeshBasicMaterial({ map: adTex }));
  ads.position.set(0, 0.75, -11.5);
  scene.add(ads);

  const goal = buildGoal(scene);
  const crowd = buildCrowd(scene);
  const clouds = buildClouds(scene);

  let excitement = 0; // 0 = calm bobbing, 1 = going bananas
  let ripple = 0;

  return {
    cheer(amount = 1) { excitement = Math.max(excitement, amount); },
    rippleNet() { ripple = 1; },
    /** Paint the white spot on the turf at x, z. */
    setSpot(x, z) { spot.position.set(x, 0.006, z); },
    update(time, dt) {
      excitement = Math.max(0, excitement - dt * 0.35);
      crowd.update(time, excitement);

      for (const c of clouds) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 110) c.position.x = -110;
      }

      ripple = Math.max(0, ripple - dt * 1.6);
      goal.back.position.z = -GOAL.depth - ripple * 0.4 * Math.abs(Math.sin(time * 22));
    },
  };
}
