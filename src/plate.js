import * as T from 'three';

export const TOP = 30.41586; // height of the plate's flat face, in mm

// The top plate: its flat face is taken off and rebuilt with the logo cut into it, or standing on it.
export function splitPlate(p) {
  const P = p.m.attributes.position.array,
    M = p.m.attributes.normal.array,
    I = p.m.index.array,
    pos = [],
    nor = [],
    K = (i) => P[i * 3].toFixed(3) + ',' + P[i * 3 + 2].toFixed(3),
    next = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const t = [I[i], I[i + 1], I[i + 2]];
    if (t.every((v) => P[v * 3 + 1] > TOP - 1e-3))
      for (let k = 0; k < 3; k++) {
        const a = t[k],
          b = t[(k + 1) % 3],
          back = K(b) + '|' + K(a);
        if (next.has(back)) next.delete(back);
        else next.set(K(a) + '|' + K(b), [a, b]);
      }
    else
      for (const v of t)
        for (let h = 0; h < 3; h++) {
          pos.push(P[v * 3 + h]);
          nor.push(M[v * 3 + h]);
        }
  }
  const by = new Map([...next.values()].map(([a, b]) => [K(a), [a, b]])),
    ring = [];
  let c = by.values().next().value;
  const s = K(c[0]);
  do {
    ring.push([P[c[0] * 3], P[c[0] * 3 + 2]]);
    c = by.get(K(c[1]));
  } while (c && K(c[0]) !== s && ring.length < 999);
  return { pos, nor, ring, m: p.m, e: p.e };
}
export const inside = (p, R) => {
  let c = false;
  for (let i = 0, j = R.length - 1; i < R.length; j = i++)
    if (
      R[i][1] > p[1] !== R[j][1] > p[1] &&
      p[0] < ((R[j][0] - R[i][0]) * (p[1] - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]
    )
      c = !c;
  return c;
};
export const area = (R) =>
  R.reduce((s, p, i) => {
    const q = R[(i + 1) % R.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0) / 2;
export function flatFace(o, hs, y, pos, nor) {
  const v = (a) => a.map((p) => new T.Vector2(p[0], p[1])),
    all = [o, ...hs].flat();
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(v(o), hs.map(v))) {
    const A = all[a],
      B = all[b],
      C = all[c],
      up = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0;
    for (const p of up ? [A, B, C] : [A, C, B]) {
      pos.push(p[0], y, p[1]);
      nor.push(0, 1, 0);
    }
  }
}
export const buffer = (pos, nor) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(
    new T.BufferAttribute(
      Uint32Array.from({ length: pos.length / 3 }, (_, i) => i),
      1,
    ),
  );
  return g;
};
