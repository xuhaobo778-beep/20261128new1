import { GESTURE_CONFIG } from '../config/config';
import type { GestureFrameResult, GestureKind, HandLandmark } from './GestureTypes';

function dist2D(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * 21 关键点手势分类器：
 * - EMA 坐标平滑滤波（消除摄像头抖动）
 * - 基于手掌尺寸（腕部 0 -> 中指根 9）归一化所有距离阈值
 * - 捏合迟滞阈值 + 多帧连续确认 + 状态冷却防抖
 * - 优先级：PINCH（选中/松开照片） > OPEN_PALM / FIST > 连续手掌平移运镜
 * - 手掌短暂离开画面时保留当前场景状态
 */
export class GestureClassifier {
  private smoothed: HandLandmark[] | null = null;
  private prevPalmCenter: { x: number; y: number } | null = null;

  private isPinching = false;
  private candidateGesture: GestureKind = 'NONE';
  private candidateFrames = 0;
  private confirmedGesture: GestureKind = 'NONE';
  private lastDispatchedState: 'OPEN_PALM' | 'FIST' | null = null;
  private lastStateSwitchTs = -Infinity;
  private missingFrames = 0;

  reset(): void {
    this.smoothed = null;
    this.prevPalmCenter = null;
    this.isPinching = false;
    this.candidateGesture = 'NONE';
    this.candidateFrames = 0;
    this.confirmedGesture = 'NONE';
    this.lastDispatchedState = null;
    this.lastStateSwitchTs = -Infinity;
    this.missingFrames = 0;
  }

  process(rawLandmarks: HandLandmark[] | null, nowMs: number): GestureFrameResult {
    if (!rawLandmarks || rawLandmarks.length < 21) {
      this.missingFrames++;
      // 手掌短暂离开镜头时保持当前场景状态，不误触任何切换
      if (this.missingFrames > 6) {
        this.smoothed = null;
        this.prevPalmCenter = null;
        this.candidateFrames = 0;
        this.candidateGesture = 'NONE';
      }
      return {
        handPresent: false,
        stableGesture: 'NONE',
        triggeredAction: null,
        panVelocityX: 0,
        panVelocityY: 0,
        landmarks: null,
      };
    }

    this.missingFrames = 0;

    // 1. 关键点 EMA 平滑滤波
    if (!this.smoothed) {
      this.smoothed = rawLandmarks.map((p) => ({ x: p.x, y: p.y, z: p.z }));
    } else {
      const a = GESTURE_CONFIG.emaAlpha;
      for (let i = 0; i < 21; i++) {
        this.smoothed[i].x += (rawLandmarks[i].x - this.smoothed[i].x) * a;
        this.smoothed[i].y += (rawLandmarks[i].y - this.smoothed[i].y) * a;
        this.smoothed[i].z += (rawLandmarks[i].z - this.smoothed[i].z) * a;
      }
    }

    const lm = this.smoothed;
    const wrist = lm[0];
    const middleMcp = lm[9];
    const palmSize = Math.max(0.05, dist2D(wrist, middleMcp));

    // 2. 先统计各手指伸展状态，彻底区分「握拳」与「拇指食指捏合」
    const { extendedCount, otherThreeExtended, indexExtended } = this.analyzeFingers(lm, palmSize);

    // 归一化捏合判定（带迟滞防抖：且排除四指全攥紧的握拳姿态）
    const pinchRatio = dist2D(lm[4], lm[8]) / palmSize;
    const isNotClosedFist = otherThreeExtended >= 1 || indexExtended;
    const wasPinching = this.isPinching;
    if (!this.isPinching && isNotClosedFist && pinchRatio < GESTURE_CONFIG.pinchOnRatio) {
      this.isPinching = true;
    } else if (this.isPinching && (!isNotClosedFist || pinchRatio > GESTURE_CONFIG.pinchOffRatio)) {
      this.isPinching = false;
    }

    // 3. 优先级分类：捏合 > 张开手掌 / 握拳
    let rawGesture: GestureKind = 'NONE';
    if (this.isPinching) {
      rawGesture = 'PINCH';
    } else if (extendedCount >= GESTURE_CONFIG.openFingersMin) {
      rawGesture = 'OPEN_PALM';
    } else if (extendedCount <= GESTURE_CONFIG.fistFingersMax) {
      rawGesture = 'FIST';
    }

    // 5. 多帧连续确认防抖
    if (rawGesture === this.candidateGesture) {
      this.candidateFrames++;
    } else {
      this.candidateGesture = rawGesture;
      this.candidateFrames = 1;
    }

    let triggeredAction: GestureFrameResult['triggeredAction'] = null;
    const prevConfirmed = this.confirmedGesture;

    if (this.candidateFrames >= GESTURE_CONFIG.confirmFrames) {
      this.confirmedGesture = this.candidateGesture;
    }

    // 捏合与松开动作具有高响应优先级
    if (this.confirmedGesture === 'PINCH' && prevConfirmed !== 'PINCH') {
      triggeredAction = 'ENTER_PHOTO';
      this.lastStateSwitchTs = nowMs;
    } else if (!this.isPinching && wasPinching && prevConfirmed === 'PINCH') {
      triggeredAction = 'EXIT_PHOTO';
      this.confirmedGesture = rawGesture;
      this.lastStateSwitchTs = nowMs;
    } else if (nowMs - this.lastStateSwitchTs >= GESTURE_CONFIG.stateCooldownMs) {
      if (this.confirmedGesture === 'OPEN_PALM' && this.lastDispatchedState !== 'OPEN_PALM') {
        triggeredAction = 'TO_SCATTER';
        this.lastDispatchedState = 'OPEN_PALM';
        this.lastStateSwitchTs = nowMs;
      } else if (this.confirmedGesture === 'FIST' && this.lastDispatchedState !== 'FIST') {
        triggeredAction = 'TO_REBUILD';
        this.lastDispatchedState = 'FIST';
        this.lastStateSwitchTs = nowMs;
      }
    }

    // 6. 手掌中心相对位移（驱动平滑阻尼旋转与俯仰，镜像翻转 x 轴与屏幕直觉一致）
    const palmX = (lm[0].x + lm[5].x + lm[17].x) / 3;
    const palmY = (lm[0].y + lm[5].y + lm[17].y) / 3;
    let panVelocityX = 0;
    let panVelocityY = 0;

    if (this.prevPalmCenter && !this.isPinching) {
      const dx = -(palmX - this.prevPalmCenter.x); // 镜像画面：手向右移 -> 场景向右旋
      const dy = palmY - this.prevPalmCenter.y;
      if (Math.abs(dx) > GESTURE_CONFIG.panDeadzone) {
        panVelocityX = Math.max(-0.12, Math.min(0.12, dx)) * GESTURE_CONFIG.panSensitivity;
      }
      if (Math.abs(dy) > GESTURE_CONFIG.panDeadzone) {
        panVelocityY = Math.max(-0.1, Math.min(0.1, dy)) * GESTURE_CONFIG.tiltSensitivity;
      }
    }
    this.prevPalmCenter = { x: palmX, y: palmY };

    return {
      handPresent: true,
      stableGesture: this.confirmedGesture,
      triggeredAction,
      panVelocityX,
      panVelocityY,
      landmarks: lm,
    };
  }

  private analyzeFingers(
    lm: HandLandmark[],
    palmSize: number
  ): { extendedCount: number; otherThreeExtended: number; indexExtended: boolean } {
    const wrist = lm[0];
    let extendedCount = 0;
    let otherThreeExtended = 0;
    let indexExtended = false;

    // 食指(8/6)、中指(12/10)、无名指(16/14)、小指(20/18)
    const fingers: Array<[number, number]> = [
      [8, 6],
      [12, 10],
      [16, 14],
      [20, 18],
    ];
    for (let i = 0; i < fingers.length; i++) {
      const [tipIdx, pipIdx] = fingers[i];
      const tipDist = dist2D(lm[tipIdx], wrist);
      const pipDist = dist2D(lm[pipIdx], wrist);
      if (tipDist > pipDist + palmSize * 0.16) {
        extendedCount++;
        if (i === 0) indexExtended = true;
        else otherThreeExtended++;
      }
    }

    // 大拇指：指尖(4)距小指根(17)距离明显大于拇指关节(3)距小指根距离
    if (dist2D(lm[4], lm[17]) > dist2D(lm[3], lm[17]) + palmSize * 0.14) {
      extendedCount++;
    }

    return { extendedCount, otherThreeExtended, indexExtended };
  }
}
