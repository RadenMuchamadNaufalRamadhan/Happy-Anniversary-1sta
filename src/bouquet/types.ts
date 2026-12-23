export type PaletteId = 'pink' | 'midnight' | 'sunset' | 'ivory';

export type RampId = 'classic' | 'detail' | 'botanical';

export type PointKind =
  | 'paper'
  | 'tissue'
  | 'ribbon'
  | 'leaf'
  | 'lily'
  | 'stamen'
  | 'rose'
  | 'filler';

export interface BouquetPoint {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  r: number;
  g: number;
  b: number;
  scale: number;
  kind: PointKind;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface PaletteConfig {
  id: PaletteId;
  label: string;
  swatch: string;
  paperDark: RGB;
  paperLight: RGB;
  tissue: RGB;
  ribbonBase: RGB;
  ribbonHighlight: RGB;
  leafDark: RGB;
  leafLight: RGB;
  lilyThroat: RGB;
  lilyCore: RGB;
  lilyEdge: RGB;
  lilySpeck: RGB;
  stamen: RGB;
  rosePalettes: Array<{ dark: RGB; light: RGB }>;
  filler: RGB;
  butterflyCore: RGB;
  butterflyEdge: RGB;
  butterflyBorder: RGB;
  bgGlow: string;
  accentHex: string;
}

export interface BouquetSettings {
  palette: PaletteId;
  ramp: RampId;
  rotationSpeed: number;
  charSize: number;
  showButterflies: boolean;
  showGlow: boolean;
  showPetals: boolean;
  autoRotate: boolean;
}

export const DEFAULT_SETTINGS: BouquetSettings = {
  palette: 'pink',
  ramp: 'classic',
  rotationSpeed: 0.38,
  charSize: 9,
  showButterflies: true,
  showGlow: true,
  showPetals: true,
  autoRotate: true,
};
