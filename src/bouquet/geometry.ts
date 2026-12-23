import { BouquetPoint, PaletteConfig, RGB } from './types';

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, v));
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp(t);
  return {
    r: lerp(a.r, b.r, k),
    g: lerp(a.g, b.g, k),
    b: lerp(a.b, b.b, k),
  };
}

function normalize(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

// Deterministic mulberry32 PRNG so palette switches never shuffle speckles
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rotatePoint(
  x: number,
  y: number,
  z: number,
  tiltX: number,
  tiltZ: number,
): [number, number, number] {
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const y1 = y * cosX - z * sinX;
  const z1 = y * sinX + z * cosX;

  const cosZ = Math.cos(tiltZ);
  const sinZ = Math.sin(tiltZ);
  const x2 = x * cosZ - y1 * sinZ;
  const y2 = x * sinZ + y1 * cosZ;
  return [x2, y2, z1];
}

export interface DriftingPetal {
  x: number;
  y: number;
  z: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  radius: number;
  angle: number;
  isBlue: boolean;
}

export function buildDriftingPetals(count = 28): DriftingPetal[] {
  const rng = createRng(4049);
  const list: DriftingPetal[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: (rng() - 0.5) * 4.8,
      y: rng() * 4.2 - 1.9,
      z: (rng() - 0.5) * 4.2,
      speedY: 0.16 + rng() * 0.22,
      swayAmp: 0.18 + rng() * 0.3,
      swayFreq: 0.8 + rng() * 1.1,
      phase: rng() * TAU,
      radius: 1.3 + rng() * 1.4,
      angle: rng() * TAU,
      isBlue: rng() < 0.24,
    });
  }
  return list;
}

export function buildBouquetPoints(palette: PaletteConfig): BouquetPoint[] {
  const points: BouquetPoint[] = [];
  const rng = createRng(1337);

  const push = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    col: RGB,
    scale: number,
    kind: BouquetPoint['kind'],
  ) => {
    const [nnx, nny, nnz] = normalize(nx, ny, nz);
    points.push({
      x,
      y,
      z,
      nx: nnx,
      ny: nny,
      nz: nnz,
      r: col.r,
      g: col.g,
      b: col.b,
      scale,
      kind,
    });
  };

  // 1. Multi-layer Korean-style pleated wrapping paper
  const layers = [
    { corners: 5, turn: 0.2, rTop: 2.38, rBot: 0.42, yTop: 0.82, yBot: -1.96, foldAmp: 0.18, isTissue: false },
    { corners: 6, turn: 0.72, rTop: 2.12, rBot: 0.44, yTop: 0.66, yBot: -1.86, foldAmp: 0.14, isTissue: false },
    { corners: 8, turn: 0.35, rTop: 1.84, rBot: 0.46, yTop: 0.74, yBot: -1.1, foldAmp: 0.09, isTissue: true },
  ];

  for (let lIdx = 0; lIdx < layers.length; lIdx++) {
    const layer = layers[lIdx];
    const stepsA = layer.isTissue ? 120 : 148;
    const stepsS = layer.isTissue ? 26 : 38;
    for (let i = 0; i < stepsA; i++) {
      const a = (i / stepsA) * TAU;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);

      // Tall sculpted wrapping peaks along corners
      const cornerWave = Math.pow(0.5 + 0.5 * Math.cos(a * layer.corners - layer.turn), 1.9);
      const pleat = Math.sin(a * layer.corners * 2 + lIdx * 1.4) * layer.foldAmp * 0.65;
      const ripple = Math.sin(a * 14 + lIdx * 0.9) * 0.032;

      // Approximate tangent perturbation for pleated normal lighting
      const dPleat = Math.cos(a * layer.corners * 2 + lIdx * 1.4) * 0.48;

      for (let j = 0; j < stepsS; j++) {
        const s = j / (stepsS - 1);
        // Pinched hourglass waist near s = 0.36 where the ribbon wraps
        const waist = 1 - Math.exp(-Math.pow((s - 0.36) / 0.13, 2)) * 0.24;
        const baseR = lerp(layer.rBot, layer.rTop, Math.pow(s, 1.08));
        const rad =
          (baseR + (pleat + ripple) * (0.25 + 0.95 * s) + cornerWave * 0.26 * Math.pow(s, 1.45)) *
          (layer.isTissue ? 1 : waist);

        const y =
          lerp(layer.yBot, layer.yTop, s) +
          (layer.isTissue ? 0.12 : 0.36) * cornerWave * Math.pow(s, 1.6) +
          Math.sin(a * 6 + lIdx) * 0.05 * s;

        const x = cosA * rad;
        const z = sinA * rad;

        // Outward normal blended with upward flare & pleat twist
        const nx = cosA - sinA * dPleat;
        const nz = sinA + cosA * dPleat;
        const ny = layer.isTissue ? 0.38 : 0.28 + 0.15 * cornerWave;

        let col: RGB;
        if (layer.isTissue) {
          col = mixRgb(palette.paperLight, palette.tissue, 0.45 + 0.55 * s);
        } else {
          const tone = clamp(0.2 + 0.62 * s + 0.22 * cornerWave + 0.16 * Math.sin(a * layer.corners * 2 + lIdx * 1.4));
          col = mixRgb(palette.paperDark, palette.paperLight, tone);
        }
        push(x, y, z, nx, ny, nz, col, layer.isTissue ? 0.92 : 1.0, layer.isTissue ? 'tissue' : 'paper');
      }
    }
  }

  // Lower flared wrapping skirt beneath the ribbon (gives balanced grounded silhouette)
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * TAU;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const skirtFold = Math.sin(a * 7 + 0.5) * 0.06;
    for (let j = 0; j < 14; j++) {
      const s = j / 13;
      const rad = lerp(0.42, 0.72, s) + skirtFold * s;
      const y = lerp(-0.96, -1.92, s);
      const col = mixRgb(palette.paperDark, palette.paperLight, 0.25 + 0.35 * (1 - s));
      push(cosA * rad, y, sinA * rad, cosA, -0.35, sinA, col, 0.96, 'paper');
    }
  }

  // 2. Satin Ribbon Collar, Dimensional Bow Loops & Tails
  const ribbonY = -0.92;
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    for (let j = 0; j < 8; j++) {
      const s = j / 7;
      const profile = Math.sin(s * Math.PI);
      const rad = 0.66 + profile * 0.05;
      const y = ribbonY + (s - 0.5) * 0.26;
      const col = mixRgb(palette.ribbonBase, palette.ribbonHighlight, profile * 0.8);
      push(cosA * rad, y, sinA * rad, cosA, (s - 0.5) * 0.55, sinA, col, 1.04, 'ribbon');
    }
  }

  // Central bow knot facing +Z
  for (let i = 0; i < 20; i++) {
    const u = (i / 19 - 0.5) * 2;
    for (let j = 0; j < 12; j++) {
      const v = (j / 11 - 0.5) * 2;
      const x = u * 0.14;
      const y = ribbonY + v * 0.13;
      const z = 0.76 + (1 - u * u * 0.6) * (1 - v * v * 0.5) * 0.11;
      const col = mixRgb(palette.ribbonBase, palette.ribbonHighlight, 0.6 + 0.35 * (1 - Math.abs(v)));
      push(x, y, z, u * 0.5, v * 0.5, 1, col, 1.05, 'ribbon');
    }
  }

  // Two puffed satin bow loops
  for (const side of [-1, 1]) {
    for (let uIdx = 0; uIdx < 34; uIdx++) {
      const u = (uIdx / 33) * TAU;
      const loopR = 0.22 + 0.2 * (0.5 - 0.5 * Math.cos(u));
      const lx = side * (0.12 + (0.5 - 0.5 * Math.cos(u)) * 0.62);
      const lyBase = Math.sin(u) * loopR * 0.72;
      const lzBase = 0.76 + Math.sin(u) * 0.08 + (1 - Math.cos(u)) * 0.08;
      for (let vIdx = 0; vIdx < 7; vIdx++) {
        const v = (vIdx / 6 - 0.5) * 2;
        const x = lx;
        const y = ribbonY + lyBase + v * 0.075;
        const z = lzBase + (1 - v * v) * 0.03;
        const col = mixRgb(palette.ribbonBase, palette.ribbonHighlight, 0.4 + 0.55 * Math.max(0, Math.sin(u) * 0.5 + 0.5));
        push(x, y, z, side * 0.4, Math.sin(u) * 0.6 + v * 0.3, 0.85, col, 1.02, 'ribbon');
      }
    }

    // Flowing ribbon tail
    for (let sIdx = 0; sIdx < 28; sIdx++) {
      const s = sIdx / 27;
      const tx = side * (0.09 + s * 0.34 + Math.sin(s * 5.2) * 0.06);
      const ty = ribbonY - 0.08 - s * 0.88;
      const tz = 0.78 + Math.sin(s * 4.5 + side) * 0.1 + s * 0.08;
      for (let wIdx = 0; wIdx < 6; wIdx++) {
        const w = (wIdx / 5 - 0.5) * 2;
        const width = lerp(0.085, 0.115, s);
        const col = mixRgb(palette.ribbonBase, palette.ribbonHighlight, 0.35 + 0.45 * (1 - s * 0.5) * (1 - Math.abs(w) * 0.4));
        push(tx + w * width, ty, tz + Math.abs(w) * 0.015, side * 0.25, 0.2, 0.95, col, 1.0, 'ribbon');
      }
    }
  }

  // 3. Lush Botanical Foliage & Arching Sprigs
  const leafCount = 34;
  for (let i = 0; i < leafCount; i++) {
    const a = (i / leafCount) * TAU + (rng() - 0.5) * 0.12;
    const isOuter = i % 2 === 0;
    const baseR = isOuter ? 1.18 + (i % 3) * 0.18 : 0.75 + (i % 3) * 0.14;
    const len = isOuter ? 1.02 : 0.74;
    const baseY = isOuter ? 0.52 : 0.72;
    const tilt = isOuter ? 0.25 : 0.52;

    for (let sIdx = 0; sIdx < 16; sIdx++) {
      const s = sIdx / 15;
      const halfW = Math.sin(Math.pow(s, 0.85) * Math.PI) * 0.24;
      for (let tIdx = -2; tIdx <= 2; tIdx++) {
        const t = tIdx / 2;
        const r = baseR + s * len * Math.cos(tilt);
        const ang = a + (t * halfW) * 0.22;
        const x = Math.cos(ang) * r;
        const z = Math.sin(ang) * r;
        const y = baseY + Math.sin(s * Math.PI) * 0.34 - s * 0.22 + s * Math.sin(tilt) * 0.38 - Math.abs(t) * 0.03;

        const col = mixRgb(palette.leafDark, palette.leafLight, 0.22 + 0.68 * s - Math.abs(t) * 0.12);
        push(x, y, z, Math.cos(ang) * 0.35, 0.88, Math.sin(ang) * 0.35, col, 0.96, 'leaf');
      }
    }
  }

  // 4. Hero Pink Stargazer Lilies (6 recurved petals + spotted throat + golden stamens)
  function addLily(cx: number, cy: number, cz: number, scale: number, tiltX: number, tiltZ: number, rotY: number) {
    const petals = 6;
    for (let p = 0; p < petals; p++) {
      const baseAngle = (p / petals) * TAU + rotY;
      const petalLift = p % 2 === 0 ? 0.06 : -0.02;
      const cosB = Math.cos(baseAngle);
      const sinB = Math.sin(baseAngle);

      for (let u = 0; u < 24; u++) {
        const s = u / 23;
        // Graceful flared stargazer petal profile
        const width = Math.sin(Math.pow(s, 0.78) * Math.PI) * 0.39 * scale;
        const arch = (s * 0.34 - Math.pow(s, 2.25) * 0.38 + petalLift) * scale;
        const len = s * 0.98 * scale;

        for (let v = -5; v <= 5; v++) {
          const t = v / 5;
          // Crisp central midrib crease + gently ruffled edge
          const cup = (Math.abs(t) * 0.08 + Math.sin(s * Math.PI * 3.5) * Math.pow(Math.abs(t), 1.6) * 0.03) * scale;
          const lx = cosB * len - sinB * (t * width);
          const lz = sinB * len + cosB * (t * width);
          const ly = arch + cup;

          const [rx, ry, rz] = rotatePoint(lx, ly, lz, tiltX, tiltZ);
          const [nx, ny, nz] = rotatePoint(-sinB * t * 0.4 + cosB * (s * 0.3), 0.92, cosB * t * 0.4 + sinB * (s * 0.3), tiltX, tiltZ);

          let col: RGB;
          if (s < 0.2) {
            col = mixRgb(palette.lilyThroat, palette.lilyCore, s / 0.2);
          } else {
            const edge = Math.abs(t);
            const tipFade = Math.max(0, (s - 0.72) / 0.28);
            col = mixRgb(palette.lilyCore, palette.lilyEdge, clamp(edge * 0.82 + tipFade * 0.65));
            if (s > 0.24 && s < 0.64 && edge < 0.65 && rng() < 0.075) {
              col = palette.lilySpeck;
            }
          }
          push(cx + rx, cy + ry, cz + rz, nx, ny, nz, col, 1.0, 'lily');
        }
      }
    }

    // Arched stamens + golden pollen anthers
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + rotY + 0.25;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      for (let sIdx = 0; sIdx < 9; sIdx++) {
        const f = sIdx / 8;
        const fx = cosA * f * 0.3 * scale;
        const fy = (f * 0.48 - Math.pow(f, 3) * 0.06) * scale;
        const fz = sinA * f * 0.3 * scale;
        const [rx, ry, rz] = rotatePoint(fx, fy, fz, tiltX, tiltZ);
        const col = f > 0.76 ? palette.stamen : mixRgb(palette.lilyThroat, palette.stamen, f * 0.5);
        push(cx + rx, cy + ry, cz + rz, rx, ry + 0.6, rz, col, f > 0.76 ? 1.15 : 0.82, 'stamen');
      }
    }
  }

  addLily(0.0, 1.38, 0.14, 1.08, 0.24, 0.08, 0.22);
  addLily(-0.98, 1.02, 0.48, 0.92, 0.48, -0.46, 0.82);
  addLily(0.98, 1.0, 0.38, 0.92, 0.42, 0.48, 1.34);
  addLily(-0.48, 1.08, -0.88, 0.88, -0.48, -0.26, 2.02);
  addLily(0.56, 1.12, -0.78, 0.88, -0.42, 0.34, 2.58);

  // 5. Layered Golden-Angle Spiral Roses
  function addRose(cx: number, cy: number, cz: number, scale: number, dark: RGB, light: RGB) {
    const total = 240;
    for (let i = 0; i < total; i++) {
      const q = i / (total - 1);
      const rad = Math.sqrt(q) * 0.54 * scale;
      const angle = i * GOLDEN_ANGLE;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const swirl = Math.sin(angle * 3.0 + q * 4.0) * 0.035 * scale;
      const curl = q * 0.34 * scale - Math.pow(q, 3.2) * 0.22 * scale;

      const x = cx + cosA * rad;
      const z = cz + sinA * rad;
      const y = cy + curl + swirl;

      const nx = cosA * (0.35 + q * 0.5);
      const nz = sinA * (0.35 + q * 0.5);
      const ny = 0.88 - q * 0.28;

      const tone = clamp(0.18 + Math.pow(q, 0.85) * 0.78 + Math.sin(angle * 3) * 0.08);
      const col = mixRgb(dark, light, tone);
      push(x, y, z, nx, ny, nz, col, 1.0, 'rose');
    }
  }

  const rosePositions: Array<[number, number, number, number]> = [
    [-0.58, 1.18, 0.78, 0.92],
    [0.58, 1.14, 0.76, 0.94],
    [0.02, 1.04, 1.16, 0.9],
    [-1.22, 0.78, -0.06, 0.86],
    [1.22, 0.82, -0.14, 0.88],
    [0.0, 1.34, -0.52, 0.94],
    [-0.9, 1.12, -0.58, 0.84],
    [0.88, 1.1, -0.62, 0.86],
    [0.14, 0.96, -1.08, 0.84],
    [-0.44, 0.82, 1.08, 0.76],
    [0.48, 0.82, 1.06, 0.78],
  ];

  rosePositions.forEach(([x, y, z, s], idx) => {
    const rp = palette.rosePalettes[idx % palette.rosePalettes.length];
    addRose(x, y, z, s, rp.dark, rp.light);
  });

  // 6. Airy Baby's Breath (Gypsophila) filler constellations
  for (let c = 0; c < 18; c++) {
    const a = (c / 18) * TAU + 0.17;
    const cr = 0.78 + (c % 3) * 0.34;
    const bx = Math.cos(a) * cr;
    const bz = Math.sin(a) * cr;
    const by = 0.88 + (c % 2) * 0.24 + rng() * 0.14;
    const subCount = 10;
    for (let k = 0; k < subCount; k++) {
      const fx = bx + (rng() - 0.5) * 0.34;
      const fy = by + (rng() - 0.5) * 0.26;
      const fz = bz + (rng() - 0.5) * 0.34;
      push(fx, fy, fz, fx, 1, fz, palette.filler, 0.88, 'filler');
    }
  }

  return points;
}

export interface ButterflyPoint {
  x: number;
  y: number;
  z: number;
  colorType: 'core' | 'edge' | 'border';
}

// Sculpted Blue Morpho butterfly point cloud with dynamic wing flap angle
export function generateButterflyTemplate(): Array<{
  side: -1 | 1;
  wx: number;
  wy: number;
  colorType: 'core' | 'edge' | 'border';
}> {
  const pts: Array<{
    side: -1 | 1;
    wx: number;
    wy: number;
    colorType: 'core' | 'edge' | 'border';
  }> = [];

  for (const side of [-1, 1] as const) {
    // Forewing (larger swept upper wing)
    for (let rIdx = 1; rIdx <= 6; rIdx++) {
      const rf = rIdx / 6;
      const steps = 6 + rIdx * 2;
      for (let i = 0; i < steps; i++) {
        const u = i / Math.max(1, steps - 1);
        const angle = lerp(-0.18, 1.32, u);
        const shape = Math.sin(u * Math.PI * 0.92 + 0.15) * (0.48 + 0.1 * Math.cos(u * 6));
        const dist = rf * shape;
        const wx = side * (0.03 + Math.cos(angle) * dist);
        const wy = Math.sin(angle) * dist * 0.86;
        const colorType =
          rf > 0.86 ? 'border' : rf > 0.62 ? 'edge' : 'core';
        pts.push({ side, wx, wy, colorType });
      }
    }

    // Hindwing (graceful lower rounded wing)
    for (let rIdx = 1; rIdx <= 4; rIdx++) {
      const rf = rIdx / 4;
      const steps = 5 + rIdx * 2;
      for (let i = 0; i < steps; i++) {
        const u = i / Math.max(1, steps - 1);
        const angle = lerp(-1.25, -0.1, u);
        const shape = Math.sin(u * Math.PI) * 0.32;
        const dist = rf * shape;
        const wx = side * (0.025 + Math.cos(angle) * dist);
        const wy = Math.sin(angle) * dist * 0.9;
        const colorType = rf > 0.84 ? 'border' : rf > 0.56 ? 'edge' : 'core';
        pts.push({ side, wx, wy, colorType });
      }
    }
  }

  return pts;
}
