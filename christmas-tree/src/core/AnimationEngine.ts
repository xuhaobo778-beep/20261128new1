import * as THREE from 'three';

/**
 * 常用缓动函数（统一无状态纯函数，零堆分配）
 */
export const Easing = {
  easeInOutCubic(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },

  easeOutCubic(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    return 1 - Math.pow(1 - x, 3);
  },

  easeInOutQuint(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
  },

  easeOutBackSoft(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    const c1 = 0.85;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  },
};

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 与帧率无关的指数平滑阻尼
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * 写入已有 Vector3 的三次贝塞尔曲线求值（零 GC 分配）
 */
export function evalCubicBezier(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  t: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  out.set(
    uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    uuu * p0.z + 3 * uu * t * p1.z + 3 * u * tt * p2.z + ttt * p3.z
  );
  return out;
}

/**
 * 二阶阻尼弹簧（支持中途变目标连续过渡、轻微自然回弹）
 */
export class DampedSpring {
  value: number;
  velocity = 0;
  target: number;
  stiffness: number;
  damping: number;

  constructor(initial: number, stiffness = 48, damping = 12) {
    this.value = initial;
    this.target = initial;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  setTarget(target: number): void {
    this.target = target;
  }

  snap(value: number): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  update(dt: number): number {
    const stepDt = Math.min(dt, 0.05);
    const force = (this.target - this.value) * this.stiffness;
    const accel = force - this.velocity * this.damping;
    this.velocity += accel * stepDt;
    this.value += this.velocity * stepDt;
    return this.value;
  }
}

/**
 * 复用型三维阻尼弹簧（避免每帧创建临时对象）
 */
export class DampedSpring3D {
  readonly value: THREE.Vector3;
  readonly velocity = new THREE.Vector3();
  readonly target: THREE.Vector3;
  stiffness: number;
  damping: number;

  constructor(initial: THREE.Vector3, stiffness = 42, damping = 11.5) {
    this.value = initial.clone();
    this.target = initial.clone();
    this.stiffness = stiffness;
    this.damping = damping;
  }

  update(dt: number): THREE.Vector3 {
    const stepDt = Math.min(dt, 0.05);
    const ax = (this.target.x - this.value.x) * this.stiffness - this.velocity.x * this.damping;
    const ay = (this.target.y - this.value.y) * this.stiffness - this.velocity.y * this.damping;
    const az = (this.target.z - this.value.z) * this.stiffness - this.velocity.z * this.damping;

    this.velocity.x += ax * stepDt;
    this.velocity.y += ay * stepDt;
    this.velocity.z += az * stepDt;

    this.value.x += this.velocity.x * stepDt;
    this.value.y += this.velocity.y * stepDt;
    this.value.z += this.velocity.z * stepDt;
    return this.value;
  }
}

/**
 * 四元数平滑球面插值工具
 */
export function slerpDamp(
  current: THREE.Quaternion,
  target: THREE.Quaternion,
  lambda: number,
  dt: number
): THREE.Quaternion {
  const alpha = 1 - Math.exp(-lambda * Math.min(dt, 0.05));
  return current.slerp(target, alpha);
}

/**
 * 确定性伪随机数生成器（保证同配置下树体自然均衡、易于调优）
 */
export function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
