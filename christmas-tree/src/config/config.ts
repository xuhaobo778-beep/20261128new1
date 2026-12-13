export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityPreset {
  tier: QualityTier;
  maxDpr: number;
  needleClusters: number;
  snowCount: number;
  bulbCount: number;
  baubleCount: number;
  bloomEnabled: boolean;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  shadowsEnabled: boolean;
  gestureFps: number;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  high: {
    tier: 'high',
    maxDpr: 2.0,
    needleClusters: 13500,
    snowCount: 1600,
    bulbCount: 340,
    baubleCount: 92,
    bloomEnabled: true,
    bloomStrength: 0.42,
    bloomRadius: 0.55,
    bloomThreshold: 0.82,
    shadowsEnabled: true,
    gestureFps: 20,
  },
  medium: {
    tier: 'medium',
    maxDpr: 1.5,
    needleClusters: 8500,
    snowCount: 950,
    bulbCount: 240,
    baubleCount: 68,
    bloomEnabled: true,
    bloomStrength: 0.34,
    bloomRadius: 0.45,
    bloomThreshold: 0.85,
    shadowsEnabled: false,
    gestureFps: 15,
  },
  low: {
    tier: 'low',
    maxDpr: 1.15,
    needleClusters: 5200,
    snowCount: 520,
    bulbCount: 170,
    baubleCount: 48,
    bloomEnabled: false,
    bloomStrength: 0,
    bloomRadius: 0,
    bloomThreshold: 1,
    shadowsEnabled: false,
    gestureFps: 12,
  },
};

export const TREE_METRICS = {
  baseY: 0,
  trunkHeight: 2.15,
  foliageStartY: 0.95,
  treeTopY: 8.65,
  maxRadius: 3.15,
  whorlCount: 16,
  starY: 8.95,
} as const;

export const ANIMATION_CONFIG = {
  // 核心状态持续时间（秒）
  scatterDuration: 2.1,     // 1.5 - 2.5s
  rebuildDuration: 2.5,     // 2.0 - 3.0s
  photoFocusDuration: 0.75, // 0.6 - 0.9s
  photoReturnDuration: 0.72,

  // 错峰范围（秒）
  maxStaggerRatio: 0.34,

  // 树态自然运动
  idleRotationSpeed: 0.14,  // rad/s
  windFrequency: 0.85,
  windStrength: 0.055,

  // 散落态漂浮与阻尼
  scatterRadiusMin: 5.5,
  scatterRadiusMax: 12.2,
  scatterDriftSpeed: 0.35,

  // 相机阻尼与边界
  cameraDefaultAzimuth: 0.25,
  cameraDefaultElevation: 0.16,
  cameraDefaultDistance: 15.4,
  cameraMinDistance: 7.5,
  cameraMaxDistance: 23.0,
  cameraMinElevation: -0.08,
  cameraMaxElevation: 0.78,
  cameraDamping: 5.2,
  cameraSpinImpulseDamping: 3.4,
} as const;

export const GESTURE_CONFIG = {
  emaAlpha: 0.34,           // 关键点平滑滤波系数
  confirmFrames: 4,         // 连续多帧确认
  stateCooldownMs: 950,     // 状态切换冷却
  pinchOnRatio: 0.36,       // 相对于手掌尺寸的捏合阈值
  pinchOffRatio: 0.50,      // 松开迟滞阈值（防抖）
  openFingersMin: 4,        // 伸展手指数 >= 4 判为张开手掌
  fistFingersMax: 1,        // 伸展手指数 <= 1 判为握拳
  panDeadzone: 0.012,       // 旋转死区
  panSensitivity: 3.8,      // 水平旋转灵敏度
  tiltSensitivity: 1.9,     // 上下俯仰灵敏度
} as const;

export const TRADITIONAL_PALETTE = {
  skyTop: 0x071229,
  skyMid: 0x0f2447,
  skyHorizon: 0x1c3a63,
  fogColor: 0x122645,
  snowGround: 0xdbe7f4,
  trunkBark: 0x4b3121,
  branchWood: 0x3e2a1d,
  pineDark: 0x133d24,
  pineMid: 0x1d5833,
  pineBright: 0x2b7242,
  snowFrost: 0xf0f6fc,
  baubleRed: 0xc9252c,
  baubleCrimson: 0x9f1822,
  baubleGold: 0xe3b14b,
  baubleSilver: 0xd8dfe8,
  ribbonRed: 0xc42029,
  bellBrass: 0xe6bc5c,
  starGold: 0xffdc72,
  lightColors: [0xffd27d, 0xffb347, 0xff5a52, 0x52c878, 0x5da9ff, 0xfff0c2],
} as const;

export function detectDefaultQuality(): QualityTier {
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  if (isMobile) {
    return cores >= 6 ? 'medium' : 'low';
  }
  return cores >= 4 ? 'high' : 'medium';
}
