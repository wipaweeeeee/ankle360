import './style.css';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LOOKS, CUTS, MARKS, MODES, VIEWS, DEFAULTS } from './config.js';
import { TOP, splitPlate, inside, area, flatFace, buffer } from './plate.js';
const $ = (i) => document.getElementById(i),
  stage = $('stage'),
  N = 10,
  say = (t) => ($('msg').textContent = t);
const S = { ...DEFAULTS };
let logos;
const scoops = {};
try {
  Object.assign(S, JSON.parse(localStorage.ankle360 || '{}'));
} catch {}
let saveT;
const save = () => {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    S.q = root.quaternion.toArray();
    try {
      localStorage.ankle360 = JSON.stringify(S);
    } catch {}
  }, 300);
};

let R;
try {
  R = new T.WebGLRenderer({ antialias: true, alpha: true });
} catch (e) {
  $('load').textContent = 'This browser has 3D graphics turned off, so the model cannot be drawn.';
  throw e;
}
R.toneMapping = T.NeutralToneMapping;
stage.prepend(R.domElement);
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(),
  root = new T.Group();
scene.add(root);
scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.38;
const key = new T.DirectionalLight(0xffffff, 2.6);
key.position.set(-2, 3, 3);
scene.add(key, key.target);
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
key.castShadow = true;
key.shadow.mapSize.set(4096, 4096);
key.shadow.normalBias = 0.12;
key.shadow.bias = -0.0002;
key.shadow.radius = 2;
const pose = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, 'XYZ'));
root.quaternion.copy(S.q ? new T.Quaternion().fromArray(S.q) : pose(...VIEWS.Angle));
const lineMat = new LineMaterial({ linewidth: 2, toneMapped: false }),
  ghostMat = new LineMaterial({ linewidth: 2, toneMapped: false, depthTest: false, depthWrite: false });
const depthMat = new T.MeshBasicMaterial({
  colorWrite: false,
  side: T.DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: 1.5,
  polygonOffsetUnits: 2,
});
const triMat = new T.MeshBasicMaterial({ wireframe: true, toneMapped: false });
const logoMat = new T.MeshBasicMaterial({ toneMapped: false, side: T.DoubleSide });
let logo, logoTri, plate;
const inlayMat = new T.MeshStandardMaterial({ roughness: 0.55, side: T.DoubleSide });
const parts = [];
let dirty = true,
  W = 1,
  H = 1;
const segs = (a) => {
  const g = new LineSegmentsGeometry();
  g.setPositions(a);
  return g;
};
const flat = (g) => {
  const p = g.attributes.position.array,
    x = g.index.array,
    o = new Float32Array(x.length * 3);
  for (let i = 0; i < x.length; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = p[x[i] * 3 + k] * 1000;
  return o;
};
const pair = (g, p) => {
  const v = new LineSegments2(g, lineMat),
    h = new LineSegments2(g, ghostMat);
  v.renderOrder = 3;
  h.renderOrder = 2;
  v.frustumCulled = h.frustumCulled = false;
  p.add(v, h);
  return [v, h];
};
async function get(u, cb) {
  const r = await fetch(u);
  if (!r.ok) throw Error(r.status);
  const rd = r.body.getReader(),
    c = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    c.push(value);
    n += value.length;
    cb?.(n);
  }
  return new Blob(c).arrayBuffer();
}
async function boot() {
  const [a, b, lj, sc] = await Promise.all([
    get(
      'models/ankle360-solid.glb',
      (n) => ($('load').textContent = `Loading the model, ${(n / 1e6).toFixed(1)} of 5.7 MB`),
    ),
    get('models/ankle360-wireframe.glb'),
    fetch('models/logos.json').then((r) => r.json()),
    get('models/logos-scoop.glb'),
  ]);
  const L = new GLTFLoader(),
    [s, w] = await Promise.all([L.parseAsync(a, ''), L.parseAsync(b, '')]);
  for (let i = 0; i < N; i++) {
    const id = 'part_' + String(i + 1).padStart(2, '0'),
      g = new T.Group(),
      m = s.scene.getObjectByName(id).geometry;
    m.scale(1000, 1000, 1000);
    const mat = new T.MeshStandardMaterial({
      roughness: 0.55,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1.5,
      polygonOffsetUnits: 2,
    });
    const surf = new T.Mesh(m, mat),
      tri = new T.Mesh(m, triMat);
    tri.renderOrder = 3;
    g.add(surf, tri);
    const f = (t) => {
      const o = w.scene.getObjectByName(id + '_' + t);
      return o ? flat(o.geometry) : new Float32Array(6);
    };
    const e = f('edges'),
      q = f('seams'),
      max = (m.index.count / 3) | 0,
      buf = new Float32Array(max * 6),
      sg = segs(buf);
    sg.attributes.instanceStart.data.setUsage(T.DynamicDrawUsage);
    root.add(g);
    parts.push({
      g,
      mat,
      surf,
      tri,
      m,
      e,
      q,
      buf: sg.attributes.instanceStart.data.array,
      sg,
      n: 0,
      d: new Float32Array(m.attributes.position.count),
      E: pair(segs(e), g),
      Q: pair(segs(q), g),
      O: pair(sg, g),
    });
  }
  logos = lj;
  {
    const c = (await L.parseAsync(sc, '')).scene;
    for (const k in logos) scoops[k] = c.getObjectByName(k).geometry;
  }
  if (!logos[S.mark]) S.mark = 'eyes';
  plate = splitPlate(parts[N - 1]);
  logo = new T.Mesh(new T.BufferGeometry(), logoMat);
  logoTri = new T.Mesh(logo.geometry, triMat);
  logoTri.renderOrder = 3;
  parts[N - 1].g.add(logo, logoTri);
  for (const p of parts) p.surf.castShadow = p.surf.receiveShadow = true;
  logo.castShadow = logo.receiveShadow = true;
  $('load').remove();
  ui();
  apply();
  new ResizeObserver(size).observe(stage);
  size();
  loop();
}
let cutKey = '',
  rings = [],
  cutY = 0;
function cutLogo() {
  const k = [S.logo, S.cut, S.logoW, S.depth, S.mark].join();
  if (k === cutKey) return;
  cutKey = k;
  const p = parts[N - 1],
    { polys, base } = logos[S.mark],
    scoop = scoops[S.mark],
    z = S.logoW / base,
    solid = S.logo && S.cut !== 'print',
    up = S.cut === 'raised',
    y2 = TOP + (up ? S.depth : -S.depth);
  const Q = polys.map((q) => q.map((R) => R.map((a) => [a[0] * z, a[1] * z])));
  rings = Q.flat();
  cutY = S.cut === 'print' ? TOP + 0.1 : S.cut === 'ridge' ? TOP : y2;
  let m = plate.m,
    e = plate.e;
  const ip = [],
    iN = [];
  if (solid) {
    const pos = plate.pos.slice(),
      nor = plate.nor.slice(),
      E = [],
      caps = [{ o: plate.ring, h: [] }, ...Q.flatMap((q) => q.slice(1).map((o) => ({ o, h: [] })))];
    for (const q of Q)
      caps
        .filter((c) => inside(q[0][0], c.o))
        .sort((a, b) => Math.abs(area(a.o)) - Math.abs(area(b.o)))[0]
        .h.push(q[0]);
    for (const c of caps) flatFace(c.o, c.h, TOP, pos, nor);
    const ln = (a, ya, b, yb) => E.push(a[0], ya, a[1], b[0], yb, b[1]);
    for (const q of Q)
      q.forEach((R, ri) => {
        const n = R.length,
          sg = (area(R) > 0 ? 1 : -1) * (ri ? -1 : 1) * (up ? -1 : 1);
        const nn = R.map((a, i) => {
            const b = R[(i + 1) % n],
              x = b[0] - a[0],
              y = b[1] - a[1],
              l = Math.hypot(x, y) || 1;
            return [(-y / l) * sg, (x / l) * sg];
          }),
          soft = (a, b) => a[0] * b[0] + a[1] * b[1] > 0.86,
          avg = (a, b) => {
            if (!soft(a, b)) return a;
            const x = a[0] + b[0],
              y = a[1] + b[1],
              l = Math.hypot(x, y);
            return [x / l, y / l];
          };
        R.forEach((a, i) => {
          const b = R[(i + 1) % n],
            pr = nn[(i + n - 1) % n],
            c = nn[i];
          ln(a, TOP, b, TOP);
          if (S.cut === 'ridge') return;
          ln(a, y2, b, y2);
          if (!soft(pr, c)) ln(a, TOP, a, y2);
          const na = avg(c, pr),
            nb = avg(c, nn[(i + 1) % n]),
            A = [a, TOP, na],
            B = [b, TOP, nb],
            C = [b, y2, nb],
            D = [a, y2, na],
            w = sg > 0 === up ? [A, C, B, A, D, C] : [A, B, C, A, C, D];
          for (const [v, y, u] of w) {
            pos.push(v[0], y, v[1]);
            nor.push(u[0], 0, u[1]);
          }
        });
      });
    m = buffer(pos, nor);
    e = new Float32Array(plate.e.length + E.length);
    e.set(plate.e);
    e.set(E, plate.e.length);
  }
  if (p.m !== plate.m) p.m.dispose();
  p.m = m;
  p.surf.geometry = p.tri.geometry = m;
  p.d = new Float32Array(m.attributes.position.count);
  p.sg.dispose();
  p.sg = segs(new Float32Array(m.index.count * 2));
  p.sg.attributes.instanceStart.data.setUsage(T.DynamicDrawUsage);
  p.buf = p.sg.attributes.instanceStart.data.array;
  p.O[0].geometry = p.O[1].geometry = p.sg;
  p.e = e;
  p.E[0].geometry.dispose();
  p.E[0].geometry = p.E[1].geometry = segs(e);
  logo.geometry.dispose();
  let g;
  if (S.cut === 'ridge') {
    // same arc as the ridges: 5.2 mm wide, full depth 2.6 mm in from the edge
    g = new T.BufferGeometry();
    const v = scoop.attributes.position.array,
      o = new Float32Array(v.length),
      r = 3.88;
    for (let i = 0; i < v.length; i += 3) {
      const d = Math.min(v[i + 1] * z, 2.6);
      o[i] = v[i] * z;
      o[i + 2] = v[i + 2] * z;
      o[i + 1] = TOP - S.depth * (Math.sqrt(r * r - (2.6 - d) ** 2) - (r - 1)) * (d > 0 ? 1 : 0);
    }
    g.setAttribute('position', new T.BufferAttribute(o, 3));
    g.setIndex(scoop.index);
    g.computeVertexNormals();
  } else {
    for (const q of Q) flatFace(q[0], q.slice(1), cutY, ip, iN);
    g = buffer(ip, iN);
  }
  logo.geometry = logoTri.geometry = g;
}
function silhouettes() {
  // where a curved surface turns away from the eye
  const c = new T.Vector3();
  for (const p of parts) {
    if (!p.g.visible || (!p.O[0].visible && !p.O[1].visible)) continue;
    p.g.worldToLocal(c.copy(cam.position));
    const P = p.m.attributes.position.array,
      Nn = p.m.attributes.normal.array,
      I = p.m.index.array,
      d = p.d,
      B = p.buf;
    let n = 0;
    for (let i = 0, j = 0; i < d.length; i++, j += 3) {
      const x = c.x - P[j],
        y = c.y - P[j + 1],
        z = c.z - P[j + 2];
      d[i] = (Nn[j] * x + Nn[j + 1] * y + Nn[j + 2] * z) / Math.sqrt(x * x + y * y + z * z);
    }
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i],
        b = I[i + 1],
        e = I[i + 2],
        A = d[a] > 0,
        Bb = d[b] > 0,
        C = d[e] > 0;
      if (A === Bb && Bb === C) continue;
      const o = A === Bb ? e : A === C ? b : a,
        u = o === a ? b : a,
        v = o === e ? b : e;
      for (const k of [u, v]) {
        const t = d[o] / (d[o] - d[k]);
        const x = P[o * 3] + t * (P[k * 3] - P[o * 3]),
          y = P[o * 3 + 1] + t * (P[k * 3 + 1] - P[o * 3 + 1]),
          z = P[o * 3 + 2] + t * (P[k * 3 + 2] - P[o * 3 + 2]),
          l = 0.4 / Math.hypot(c.x - x, c.y - y, c.z - z);
        B[n++] = x + (c.x - x) * l;
        B[n++] = y + (c.y - y) * l;
        B[n++] = z + (c.z - z) * l;
      }
    }
    p.n = n / 6;
    p.sg.instanceCount = p.n;
    p.sg.attributes.instanceStart.data.needsUpdate = true;
  }
}
const mix = (a, b, t) => new T.Color(a).lerpColors(new T.Color(a), new T.Color(b), t);
function apply() {
  const m = S.mode,
    ln = m !== 'solid' && m !== 'mesh',
    wire = m === 'wire',
    g = wire ? Math.max(S.ghost, 0.02) : S.ghost;
  stage.style.background = S.ground;
  const lum = new T.Color(S.ground).getHSL({}).l,
    c = new T.Color(S.ground);
  $('tip').style.color = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b > 0.2 ? '#121212' : '#fff';
  lineMat.color.set(S.line);
  triMat.color.set(S.line);
  ghostMat.color.copy(mix(m === 'both' ? S.body : S.ground, S.line, g));
  lineMat.linewidth = ghostMat.linewidth = S.weight;
  parts.forEach((p, i) => {
    p.g.visible = !S.off.includes(i);
    p.g.position.y = (i - (N - 1) / 2) * S.explode * 34;
    p.mat.color.set(S.pc[i] || S.body);
    p.surf.material = m === 'solid' || m === 'both' ? p.mat : depthMat;
    p.tri.visible = m === 'mesh';
    for (const [k, on] of [
      ['E', S.edges],
      ['Q', S.seams],
      ['O', S.sil],
    ]) {
      p[k][0].visible = ln && on;
      p[k][1].visible = ln && on && g > 0;
    }
  });
  const mx = logos[S.mark].max;
  $('logoW').max = mx;
  S.logoW = Math.min(S.logoW, mx);
  for (const b of $('marks').children) b.ariaPressed = b.dataset.k === S.mark;
  cutLogo();
  const pr = S.cut === 'print',
    lit = m === 'solid' || m === 'both',
    lc = S.logoC || S.line;
  logo.visible = S.logo;
  logoTri.visible = S.logo && m === 'mesh';
  logo.renderOrder = pr || S.fill ? 4 : 0;
  logoMat.color.set(lc);
  inlayMat.color.set(S.fill ? lc : S.pc[N - 1] || S.body);
  logo.material = pr ? logoMat : lit ? inlayMat : S.fill ? logoMat : depthMat;
  $('ldep').hidden = $('lfill').hidden = pr;
  for (const b of $('cuts').children) b.ariaPressed = b.dataset.k === S.cut;
  $('logoC').value = S.logoC || S.line;
  $('lsize').hidden = !S.logo;
  $('lineopts').hidden = !ln;
  for (const k of [
    'weight',
    'ghost',
    'body',
    'line',
    'ground',
    'explode',
    'fov',
    'spin',
    'logoW',
    'depth',
    'light',
  ])
    $(k).value = S[k];
  for (const k of ['edges', 'sil', 'seams', 'clear', 'logo', 'fill']) $(k).checked = S[k];
  for (const b of $('looks').children) b.ariaPressed = b.dataset.k === S.look;
  for (const b of $('modes').children) b.ariaPressed = b.dataset.k === m;
  parts.forEach((p, i) => {
    $('p' + i).checked = p.g.visible;
    $('c' + i).value = S.pc[i] || S.body;
  });
  $('ridgeC').value = S.pc[7] || S.body;
  $('centreC').value = S.pc[9] || S.body;
  $('match').hidden = !Object.keys(S.pc).length;
  dirty = true;
  save();
}
function frame() {
  const f = T.MathUtils.degToRad(S.fov),
    r = 104 + S.explode * 110,
    asp = W / H,
    d = r / Math.sin(f / 2) / Math.min(1, asp) / S.zoom;
  cam.fov = S.fov;
  cam.aspect = asp;
  cam.position.z = Math.max(d, 20);
  const big = 400;
  cam.near = Math.max(d - big, 1);
  cam.far = d + big;
  cam.updateProjectionMatrix();
  const v = 2 * d * Math.tan(f / 2);
  root.position.set(S.px * v, S.py * v, 0);
  key.target.position.copy(root.position);
  const n = new T.Vector3(0, 1, 0).applyQuaternion(root.quaternion),
    u = new T.Vector3(Math.cos(S.light), Math.sin(S.light), 0); // skims the top face, so relief shows
  u.addScaledVector(n, -u.dot(n))
    .normalize()
    .addScaledVector(n, 0.45 * Math.max(-1, Math.min(1, n.z * 4)));
  u.z += 0.12;
  key.position.copy(u).normalize().multiplyScalar(500).add(root.position);
  const c = key.shadow.camera;
  c.left = c.bottom = -r - 4;
  c.right = c.top = r + 4;
  c.near = 500 - r - 10;
  c.far = 500 + r + 10;
  c.updateProjectionMatrix();
  scene.updateMatrixWorld(true);
}
function draw() {
  frame();
  silhouettes();
  R.render(scene, cam);
}
function size() {
  W = stage.clientWidth;
  H = stage.clientHeight;
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.setSize(W, H, false);
  dirty = true;
}
const Y = new T.Vector3(0, 1, 0),
  tq = new T.Quaternion();
let last = 0,
  vx = 0,
  vy = 0,
  held = false;
const turn = (x, y, z = 0) => {
  root.quaternion.premultiply(tq.setFromEuler(new T.Euler(y, x, z)));
  root.quaternion.normalize();
  dirty = true;
  save();
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function loop(t = 0) {
  requestAnimationFrame(loop);
  const dt = Math.min((t - last) / 1000, 0.05);
  last = t;
  if (S.spin && !held) {
    root.quaternion.multiply(tq.setFromAxisAngle(Y, S.spin * dt * 1.6));
    dirty = true;
  }
  if (!held && !calm && Math.abs(vx) + Math.abs(vy) > 0.0004) {
    turn(vx, vy);
    vx *= 0.93;
    vy *= 0.93;
  }
  if (dirty) {
    dirty = false;
    draw();
  }
}
{
  const P = new Map();
  let mode = '',
    pd = 0,
    pa = 0,
    lt = 0;
  const zoom = (k) => {
    S.zoom = Math.min(12, Math.max(0.3, S.zoom * k));
    dirty = true;
    save();
  };
  stage.oncontextmenu = (e) => e.preventDefault();
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    P.set(e.pointerId, [e.clientX, e.clientY]);
    held = true;
    vx = vy = 0;
    pd = 0;
    mode = e.button ? 'pan' : e.shiftKey ? 'roll' : 'spin';
  };
  stage.onpointermove = (e) => {
    const p = P.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    p[0] = e.clientX;
    p[1] = e.clientY;
    if (P.size === 2) {
      const [a, b] = [...P.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]),
        an = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (pd) {
        zoom(d / pd);
        const da = an - pa;
        if (Math.abs(da) < 1) turn(0, 0, -da);
      }
      pd = d;
      pa = an;
      S.px += dx / 2 / H;
      S.py -= dy / 2 / H;
      return;
    }
    if (mode === 'pan') {
      S.px += dx / H;
      S.py -= dy / H;
      dirty = true;
      save();
    } else if (mode === 'roll') turn(0, 0, -dx * 0.008);
    else {
      vx = dx * 0.008;
      vy = dy * 0.008;
      lt = e.timeStamp;
      turn(vx, vy);
    }
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    P.delete(e.pointerId);
    pd = 0;
    held = P.size > 0;
    if (mode !== 'spin' || e.timeStamp - lt > 60) vx = vy = 0;
  };
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false },
  );
  stage.onkeydown = (e) => {
    const k = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (k) {
      turn(...k);
      e.preventDefault();
    }
    if (e.key === '+' || e.key === '=') zoom(1.1);
    if (e.key === '-') zoom(0.9);
  };
}
const paint = (i, c) => {
  S.pc[i] = c;
  S.look = '';
  if (S.mode !== 'solid') S.mode = 'both';
  apply();
}; // line-only modes have no surface to colour
function ui() {
  const btn = (o, box, f, st) => {
    for (const k in o) {
      const b = document.createElement('button');
      b.dataset.k = k;
      b.textContent = typeof o[k] === 'string' ? o[k] : k;
      if (st)
        Object.assign(b.style, {
          background: o[k].ground,
          color: o[k].line === '#121212' ? '#121212' : o[k].line,
        });
      b.onclick = () => f(k);
      $(box).append(b);
    }
  };
  btn(
    LOOKS,
    'looks',
    (k) => {
      Object.assign(S, LOOKS[k], { look: k, pc: {}, logoC: null });
      apply();
    },
    1,
  );
  for (const k in MARKS) {
    const q = logos[k].polys,
      b = document.createElement('button'),
      X = q.flat(2).map((p) => p[0]),
      Z = q.flat(2).map((p) => p[1]),
      x = Math.min(...X),
      y = Math.min(...Z);
    b.dataset.k = k;
    b.ariaLabel = b.title = MARKS[k];
    b.innerHTML = `<svg viewBox="${x} ${y} ${Math.max(...X) - x} ${Math.max(...Z) - y}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${q
      .flat()
      .map((R) => 'M' + R.map((p) => p[0] + ' ' + p[1]).join('L') + 'Z')
      .join('')}"/></svg>`;
    b.onclick = () => {
      S.logoW = Math.round((S.logoW / logos[S.mark].max) * logos[k].max);
      S.mark = k;
      apply();
    };
    $('marks').append(b);
  }
  btn(CUTS, 'cuts', (k) => {
    S.cut = k;
    apply();
  });
  btn(MODES, 'modes', (k) => {
    if (k === 'wire') S.ghost = 1;
    else if (S.mode === 'wire') S.ghost = 0;
    S.mode = k;
    S.look = '';
    apply();
  });
  btn(VIEWS, 'views', (k) => {
    root.quaternion.copy(pose(...VIEWS[k]));
    S.zoom = 1;
    S.px = S.py = S.spin = 0;
    vx = vy = 0;
    apply();
  });
  for (const k of ['weight', 'ghost', 'explode', 'fov', 'spin', 'logoW', 'depth', 'light'])
    $(k).oninput = (e) => {
      S[k] = k === 'spin' && Math.abs(e.target.value) < 0.08 ? 0 : +e.target.value;
      apply();
    };
  for (const k of ['body', 'line', 'ground', 'logoC'])
    $(k).oninput = (e) => {
      S[k] = e.target.value;
      S.look = '';
      apply();
    };
  for (const k of ['edges', 'sil', 'seams', 'clear', 'logo', 'fill'])
    $(k).onchange = (e) => {
      S[k] = e.target.checked;
      apply();
    };
  $('parts').innerHTML = parts
    .map(
      (_, i) =>
        `<div><label class="c"><input type="checkbox" id="p${i}">Part ${i + 1}${{ 7: ', ridges', 9: ', centre plate' }[i] || ''}</label><input type="color" id="c${i}" aria-label="Colour of part ${i + 1}"></div>`,
    )
    .join('');
  parts.forEach((_, i) => {
    $('p' + i).onchange = (e) => {
      S.off = S.off.filter((x) => x !== i);
      if (!e.target.checked) S.off.push(i);
      apply();
    };
    $('c' + i).oninput = (e) => paint(i, e.target.value);
  });
  $('ridgeC').oninput = (e) => paint(7, e.target.value);
  $('centreC').oninput = (e) => paint(9, e.target.value);
  $('match').onclick = () => {
    S.pc = {};
    apply();
  };
}
const thin = (c) => {
  const o = [c[0]];
  for (let i = 1; i < c.length - 1; i++) {
    const a = o[o.length - 1],
      b = c[i + 1],
      p = c[i],
      x = b[0] - a[0],
      y = b[1] - a[1],
      l = Math.hypot(x, y);
    if (l < 0.02 || Math.abs(x * (p[1] - a[1]) - y * (p[0] - a[0])) / l > 0.025) o.push(p);
  }
  o.push(c[c.length - 1]);
  return o;
};
const F2 = (p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2);
function svg() {
  // projects every line, then hides what the solid covers
  frame();
  silhouettes();
  {
    const v = new T.Vector3();
    let far = 1;
    for (const p of parts)
      if (p.g.visible)
        for (let i = 0; i < p.e.length; i += 6) {
          v.fromArray(p.e, i).applyMatrix4(p.g.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
          if (-v.z < cam.near) {
            far = 5;
            continue;
          }
          v.applyMatrix4(cam.projectionMatrix);
          far = Math.max(far, Math.abs(v.x) * 1.04, Math.abs(v.y) * 1.04);
        }
    cam.zoom = 1 / far;
    cam.updateProjectionMatrix();
  } // whole product, even when zoomed in
  const k = Math.min(3, 4096 / Math.max(W, H), R.capabilities.maxTextureSize / Math.max(W, H)),
    w = (W * k) | 0,
    h = (H * k) | 0,
    rt = new T.WebGLRenderTarget(w, h),
    px = new Uint8Array(w * h * 4);
  const dm = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { n: { value: cam.near }, f: { value: cam.far } },
    vertexShader:
      'varying float z;void main(){vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader:
      'varying float z;uniform float n,f;void main(){float d=clamp((z-n)/(f-n),0.,.99999);vec3 e=fract(d*vec3(1.,255.,65025.));e-=e.yzz*vec3(1./255.,1./255.,0.);gl_FragColor=vec4(e,1.);}',
  });
  const vis = [];
  for (const p of parts)
    for (const o of p.g.children) {
      vis.push([o, o.visible]);
      o.visible = o === p.surf || (o === logo && S.logo && S.cut !== 'print');
    }
  const env = scene.environment;
  scene.overrideMaterial = dm;
  R.setRenderTarget(rt);
  R.setClearColor(0xffffff, 1);
  R.clear();
  R.render(scene, cam);
  R.readRenderTargetPixels(rt, 0, 0, w, h, px);
  R.setRenderTarget(null);
  R.setClearColor(0, 0);
  scene.overrideMaterial = null;
  for (const [o, v] of vis) o.visible = v;
  rt.dispose();
  dm.dispose();
  const rng = cam.far - cam.near,
    D = (x, y) => {
      let m = 0;
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const X = Math.min(w - 1, Math.max(0, x + i)),
            Yy = Math.min(h - 1, Math.max(0, y + j)),
            q = (Yy * w + X) * 4,
            d = px[q] / 255 + px[q + 1] / 65025 + px[q + 2] / 16581375;
          if (d > m) m = d;
        }
      return cam.near + m * rng;
    };
  const shown = [],
    hid = [],
    a = new T.Vector3(),
    b = new T.Vector3(),
    M = new T.Matrix4(),
    fy = cam.zoom / Math.tan(T.MathUtils.degToRad(S.fov) / 2),
    sw = S.weight * cam.zoom,
    sx = (v) => [W / 2 + ((v.x / -v.z) * fy * H) / 2, H / 2 - ((v.y / -v.z) * fy * H) / 2, -v.z];
  for (const p of parts) {
    if (!p.g.visible) continue;
    M.multiplyMatrices(cam.matrixWorldInverse, p.g.matrixWorld);
    for (const [A, n, on, tol] of [
      [p.e, p.e.length / 6, S.edges, 0.15],
      [p.q, p.q.length / 6, S.seams, 0.15],
      [p.buf, p.n, S.sil, 0.5],
    ]) {
      if (!on) continue;
      for (let i = 0; i < n; i++) {
        const s = sx(a.fromArray(A, i * 6).applyMatrix4(M)),
          e = sx(b.fromArray(A, i * 6 + 3).applyMatrix4(M)),
          L = Math.hypot(e[0] - s[0], e[1] - s[1]);
        if (L < 0.01) continue;
        const c = Math.max(1, Math.ceil(L / 3)),
          P = (t) => [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t];
        let st = 0,
          was = null;
        for (let j = 0; j < c; j++) {
          const t = (j + 0.5) / c,
            q = P(t),
            z = 1 / (1 / s[2] + (1 / e[2] - 1 / s[2]) * t),
            v = z < D((q[0] * k) | 0, ((H - q[1]) * k) | 0) + tol;
          if (was === null) was = v;
          if (v !== was) {
            (was ? shown : hid).push([P(st / c), P(j / c)]);
            st = j;
            was = v;
          }
        }
        (was ? shown : hid).push([P(st / c), P(1)]);
      }
    }
  }
  const path = (l) => {
    const K = (p) => Math.round(p[0] * 20) + ',' + Math.round(p[1] * 20),
      at = new Map(),
      used = new Uint8Array(l.length);
    l.forEach((s, i) =>
      s.forEach((p, j) => {
        const q = K(p);
        (at.get(q) || at.set(q, []).get(q)).push([i, j]);
      }),
    );
    const nx = (p) => {
      for (const [i, j] of at.get(K(p)) || [])
        if (!used[i]) {
          used[i] = 1;
          return l[i][1 - j];
        }
    };
    let o = '';
    const F = (p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2);
    l.forEach((s, i) => {
      if (used[i]) return;
      used[i] = 1;
      const c = [s[0], s[1]];
      let p;
      while ((p = nx(c[c.length - 1]))) c.push(p);
      while ((p = nx(c[0]))) c.unshift(p);
      o += 'M' + thin(c).map(F).join('L');
    });
    return o;
  };
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  const all = S.ghost > 0 ? shown.concat(hid) : shown;
  for (const s of all)
    for (const p of s) {
      x0 = Math.min(x0, p[0]);
      x1 = Math.max(x1, p[0]);
      y0 = Math.min(y0, p[1]);
      y1 = Math.max(y1, p[1]);
    }
  let ld = '',
    clip = '';
  if (S.logo && parts[N - 1].g.visible && (S.cut === 'print' || S.fill)) {
    M.multiplyMatrices(cam.matrixWorldInverse, logo.matrixWorld);
    a.set(0, TOP, 0).applyMatrix4(M);
    b.set(0, 1, 0).transformDirection(M);
    const lp = (y) =>
      rings
        .map(
          (r) =>
            'M' +
            thin(
              r.map(([x, z]) => {
                const p = sx(a.set(x, y, z).applyMatrix4(M));
                x0 = Math.min(x0, p[0]);
                x1 = Math.max(x1, p[0]);
                y0 = Math.min(y0, p[1]);
                y1 = Math.max(y1, p[1]);
                return p;
              }),
            )
              .map(F2)
              .join('L') +
            'Z',
        )
        .join('');
    if (a.dot(b) < 0) {
      ld = lp(cutY);
      if (S.cut === 'engraved') clip = lp(TOP);
    }
  }
  cam.zoom = 1;
  if (!all.length && !ld) return null;
  cam.zoom = 1;
  const pad = sw + 2;
  x0 -= pad;
  y0 -= pad;
  x1 += pad;
  y1 += pad;
  const f = (v) => v.toFixed(1);
  dirty = true;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0)} ${f(y0)} ${f(x1 - x0)} ${f(y1 - y0)}" width="${f(x1 - x0)}" height="${f(y1 - y0)}" fill="none" stroke="${S.line}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round">` +
    (S.ghost > 0 ? `<path id="hidden-lines" stroke-opacity="${S.ghost}" d="${path(hid)}"/>` : '') +
    (clip ? `<clipPath id="cut"><path clip-rule="evenodd" d="${clip}"/></clipPath>` : '') +
    (ld
      ? `<path id="logo"${clip ? ' clip-path="url(#cut)"' : ''} fill="${S.logoC || S.line}" stroke="none" fill-rule="evenodd" d="${ld}"/>`
      : '') +
    `<path id="visible-lines" d="${path(shown)}"/></svg>`
  );
}
function png() {
  const k = 4096 / Math.max(W, H),
    max = Math.min(1, R.capabilities.maxTextureSize / 4096),
    q = k * max;
  R.setPixelRatio(1);
  R.setSize(Math.round(W * q), Math.round(H * q), false);
  lineMat.linewidth = ghostMat.linewidth = S.weight * q;
  if (!S.clear) {
    R.setClearColor(new T.Color(S.ground), 1);
  }
  R.render(scene, cam);
  const pr = new Promise((r) => R.domElement.toBlob(r, 'image/png'));
  R.setClearColor(0, 0);
  lineMat.linewidth = ghostMat.linewidth = S.weight;
  size();
  draw();
  return pr;
}
function out(name, data) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  say('Saved ' + name);
}
async function model() {
  // the parts as shown now, logo cut included, in metres
  const w = new T.Group();
  w.name = 'ankle360';
  w.scale.setScalar(0.001);
  parts.forEach((p, i) => {
    if (!p.g.visible) return;
    const x = new T.Mesh(p.m, p.mat);
    x.name = 'part_' + String(i + 1).padStart(2, '0');
    x.position.copy(p.g.position);
    w.add(x);
  });
  if (S.logo && parts[N - 1].g.visible) {
    const x = new T.Mesh(
      logo.geometry,
      S.cut === 'print'
        ? new T.MeshStandardMaterial({ color: S.logoC || S.line, side: T.DoubleSide, roughness: 0.6 })
        : inlayMat,
    );
    x.name = 'logo';
    x.position.copy(parts[N - 1].g.position);
    w.add(x);
  }
  return new Blob([await new GLTFExporter().parseAsync(w, { binary: true })], { type: 'model/gltf-binary' });
}
const mk = () => {
  const s = svg();
  if (!s) say('No lines to export. Turn on edges or show a part.');
  return s;
};
$('svg').onclick = () => {
  const s = mk();
  if (s) out('ankle360.svg', new Blob([s], { type: 'image/svg+xml' }));
};
$('copy').onclick = async () => {
  const s = mk();
  if (s)
    try {
      await navigator.clipboard.writeText(s);
      say('Copied. Paste it straight into Figma.');
    } catch {
      say('The browser blocked copying.');
    }
};
$('png').onclick = async () => out('ankle360.png', await png());
$('glb').onclick = async () => out('ankle360.glb', await model());
boot().catch((e) => {
  const l = $('load');
  if (l) l.textContent = 'The model did not load. Reload the page to try again.';
  console.error(e);
});
