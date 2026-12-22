// Everything you are likely to tweak: presets, logo names, starting values.

export const LOOKS = {
  Drafted: { mode: 'both', body: '#ffffff', line: '#121212', ground: '#ff5b2e', weight: 1.6, ghost: 0 },
  Studio: { mode: 'solid', body: '#f4f4f2', line: '#121212', ground: '#b9c7c4', weight: 1.6, ghost: 0 },
  Ink: { mode: 'outline', body: '#ffffff', line: '#000000', ground: '#ffffff', weight: 1.8, ghost: 0 },
  Cobalt: { mode: 'outline', body: '#1f3bff', line: '#ffffff', ground: '#1f3bff', weight: 1.8, ghost: 0.25 },
  Neon: { mode: 'wire', body: '#101010', line: '#d8ff3e', ground: '#101010', weight: 1, ghost: 1 },
  Blush: { mode: 'wire', body: '#ffd1dc', line: '#d3172e', ground: '#ffd1dc', weight: 1.2, ghost: 1 },
};
export const CUTS = {
  ridge: 'Cut like ridges',
  engraved: 'Engraved flat',
  raised: 'Raised',
  print: 'Printed',
};
export const MARKS = {
  eyes: 'Logo 1, 360 inside the letters',
  pills: 'Logo 2, capsules',
  orbit: 'Logo 4, tilted ring',
  spec: 'Logo 3, with fine text',
  inline: 'Logo 5, outlined italic',
  chain: 'Logo 6, linked eyes to the right',
  linked: 'Logo 8, linked eyes centred',
  orbits: 'Logo 9, layered ring',
  stacked: 'Logo 10, stacked rings',
  split: 'Logo 11, sliced 360',
};
export const MODES = {
  solid: 'Solid',
  both: 'Solid + lines',
  outline: 'Outline',
  wire: 'Wireframe',
  mesh: 'Triangle mesh',
};
export const VIEWS = {
  Angle: [0.55, -0.6, 0],
  Side: [0, 0, 0],
  Top: [Math.PI / 2, 0, 0],
  Under: [-Math.PI / 2, 0, 0],
  Low: [0.18, 0.5, 0],
  Tilted: [0.75, 0.2, 0.6],
};

export const DEFAULTS = {
  ...LOOKS.Drafted,
  look: 'Drafted',
  edges: true,
  sil: true,
  seams: false,
  explode: 0,
  fov: 28,
  spin: 0,
  clear: true,
  zoom: 1,
  px: 0,
  py: 0,
  q: null,
  off: [],
  pc: {},
  logo: true,
  logoW: 100,
  logoC: null,
  cut: 'ridge',
  depth: 1,
  fill: false,
  light: 2.5,
  mark: 'eyes',
};
