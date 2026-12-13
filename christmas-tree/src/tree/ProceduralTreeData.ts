import * as THREE from 'three';
import { ANIMATION_CONFIG, TREE_METRICS } from '../config/config';
import { createSeededRandom } from '../core/AnimationEngine';

export interface BranchSegment {
  start: THREE.Vector3;
  mid: THREE.Vector3;
  end: THREE.Vector3;
  direction: THREE.Vector3;
  length: number;
  baseRadius: number;
  whorlIndex: number;
  heightNorm: number; // 0 (bottom) -> 1 (top)
  azimuth: number;
  droop: number;
  hasSnow: boolean;
  /** 散落模式下的独立目标中心与惯性参数 */
  scatterPos: THREE.Vector3;
  scatterRot: THREE.Euler;
  stagger: number;
  floatPhase: number;
}

export interface AnchorPoint {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  heightNorm: number;
  azimuth: number;
  branchIndex: number;
}

export interface TreeSkeleton {
  branches: BranchSegment[];
  ornamentAnchors: AnchorPoint[];
  photoAnchors: AnchorPoint[];
}

/**
 * 程序化生成真实挪威云杉（传统欧美圣诞树）的自然多层枝干骨架：
 * - 非规则轮生枝条（whorls），底部粗长微微下垂并在梢端优雅上翘
 * - 层间保留自然空隙与不规则伸展长度，绝非规则绿色圆锥
 */
export function generateTreeSkeleton(seed = 12252026): TreeSkeleton {
  const rand = createSeededRandom(seed);
  const branches: BranchSegment[] = [];
  const ornamentAnchors: AnchorPoint[] = [];
  const photoAnchors: AnchorPoint[] = [];

  const { foliageStartY, treeTopY, maxRadius, whorlCount } = TREE_METRICS;
  const foliageHeight = treeTopY - foliageStartY;

  for (let w = 0; w < whorlCount; w++) {
    const hNorm = w / (whorlCount - 1); // 0 底部 -> 1 顶部
    // 稍微不均匀的层高（底部稍疏、中上微密、顶部收尖）
    const baseY = foliageStartY + Math.pow(hNorm, 0.96) * (foliageHeight - 0.35);

    // 真实云杉轮廓曲线：上窄下宽，底端丰满但不死板
    const profileRadius = maxRadius * Math.pow(1 - hNorm * 0.93, 0.84) + 0.14;
    // 每轮主枝数量：底层 9~10 枝，顶层 4~5 枝
    const branchCount = Math.max(4, Math.round(9.5 - hNorm * 5.2 + (rand() - 0.5) * 1.4));
    const whorlAngleOffset = w * 0.68 + rand() * 0.45;

    for (let b = 0; b < branchCount; b++) {
      // 随机角度扰动，制造枝叶间自然呼吸空隙
      const azimuth =
        whorlAngleOffset + (b / branchCount) * Math.PI * 2 + (rand() - 0.5) * (0.42 / Math.max(1, branchCount * 0.25));
      const lengthJitter = 0.78 + rand() * 0.42;
      const length = Math.max(0.28, profileRadius * lengthJitter);
      const yOffset = (rand() - 0.5) * 0.24 * (1 - hNorm * 0.5);

      const startY = baseY + yOffset;
      const trunkR = 0.24 * (1 - hNorm * 0.8) + 0.04;
      const cosA = Math.cos(azimuth);
      const sinA = Math.sin(azimuth);

      const start = new THREE.Vector3(cosA * trunkR * 0.65, startY, sinA * trunkR * 0.65);

      // 下层大枝微下垂，上层小枝微上扬，末梢带一点自然翘起
      const droop = (1 - hNorm) * 0.42 - hNorm * 0.26 + (rand() - 0.5) * 0.14;
      const mid = new THREE.Vector3(
        cosA * (trunkR * 0.65 + length * 0.52),
        startY - droop * length * 0.52,
        sinA * (trunkR * 0.65 + length * 0.52)
      );
      const tipLift = 0.12 + hNorm * 0.16;
      const end = new THREE.Vector3(
        cosA * (trunkR * 0.65 + length),
        startY - droop * length * 0.62 + tipLift * length * 0.35,
        sinA * (trunkR * 0.65 + length)
      );

      const direction = new THREE.Vector3().subVectors(end, start).normalize();
      const baseRadius = (0.055 * (1 - hNorm * 0.68) + 0.015) * (0.85 + rand() * 0.3);

      // 散落目标位置：沿球面自然向外展开
      const scatterR =
        ANIMATION_CONFIG.scatterRadiusMin +
        rand() * (ANIMATION_CONFIG.scatterRadiusMax - ANIMATION_CONFIG.scatterRadiusMin);
      const sTheta = azimuth + (rand() - 0.5) * 0.9;
      const sY = 1.2 + hNorm * 7.8 + (rand() - 0.5) * 3.6;
      const scatterPos = new THREE.Vector3(
        Math.cos(sTheta) * scatterR,
        Math.max(0.8, sY),
        Math.sin(sTheta) * scatterR
      );

      const branchIndex = branches.length;
      branches.push({
        start,
        mid,
        end,
        direction,
        length,
        baseRadius,
        whorlIndex: w,
        heightNorm: hNorm,
        azimuth,
        droop,
        hasSnow: rand() < 0.68,
        scatterPos,
        scatterRot: new THREE.Euler((rand() - 0.5) * 2.4, rand() * Math.PI * 2, (rand() - 0.5) * 2.4),
        stagger: hNorm * 0.22 + rand() * 0.12,
        floatPhase: rand() * Math.PI * 2,
      });

      // 在中段与偏外段生成装饰物挂载点（深浅错落分布）
      if (w < whorlCount - 1) {
        const outerT = 0.58 + rand() * 0.34;
        const anchorPos = evalQuadraticPoint(start, mid, end, outerT);
        anchorPos.y -= 0.08;
        ornamentAnchors.push({
          position: anchorPos,
          normal: new THREE.Vector3(cosA, 0.15, sinA).normalize(),
          heightNorm: hNorm,
          azimuth,
          branchIndex,
        });

        // 较大枝条内侧再加一处深度错落挂点
        if (length > 1.35 && rand() < 0.55) {
          const innerT = 0.36 + rand() * 0.2;
          const innerPos = evalQuadraticPoint(start, mid, end, innerT);
          innerPos.y -= 0.07;
          ornamentAnchors.push({
            position: innerPos,
            normal: new THREE.Vector3(cosA, 0.2, sinA).normalize(),
            heightNorm: hNorm,
            azimuth,
            branchIndex,
          });
        }

        // 黄金观察高度带（中下到中上外缘）提供纪念相框挂点（最多支持 30 张）
        if (hNorm >= 0.12 && hNorm <= 0.82 && b % 2 === w % 2) {
          const pPos = evalQuadraticPoint(start, mid, end, 0.78);
          pPos.x += cosA * 0.18;
          pPos.z += sinA * 0.18;
          pPos.y -= 0.04;
          photoAnchors.push({
            position: pPos,
            normal: new THREE.Vector3(cosA, 0.08, sinA).normalize(),
            heightNorm: hNorm,
            azimuth,
            branchIndex,
          });
        }
      }
    }
  }

  // 打乱相框挂点顺序但按方位角尽量分散，确保上传少量照片时也分布均匀
  photoAnchors.sort((a, b) => {
    const bucketA = Math.floor(a.heightNorm * 4) + (a.azimuth % 1.7);
    const bucketB = Math.floor(b.heightNorm * 4) + (b.azimuth % 1.7);
    return bucketA - bucketB;
  });

  return { branches, ornamentAnchors, photoAnchors };
}

export function evalQuadraticPoint(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  t: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  const u = 1 - t;
  out.set(
    u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z
  );
  return out;
}
