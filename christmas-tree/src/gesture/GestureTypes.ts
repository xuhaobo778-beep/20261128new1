export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export type GestureKind = 'NONE' | 'FIST' | 'OPEN_PALM' | 'PINCH';

export interface GestureFrameResult {
  handPresent: boolean;
  /** 经过多帧确认后的当前稳定手势 */
  stableGesture: GestureKind;
  /** 仅在满足冷却和防抖时触发一次离散动作事件 */
  triggeredAction: 'TO_REBUILD' | 'TO_SCATTER' | 'ENTER_PHOTO' | 'EXIT_PHOTO' | null;
  /** 经过死区与缩放过滤后的手掌水平/垂直移动速度（驱动阻尼运镜） */
  panVelocityX: number;
  panVelocityY: number;
  landmarks: HandLandmark[] | null;
}

export type WorkerInMessage =
  | { type: 'init'; wasmBaseUrl: string; modelAssetUrl: string }
  | { type: 'frame'; bitmap: ImageBitmap; timestampMs: number }
  | { type: 'dispose' };

export type WorkerOutMessage =
  | { type: 'ready' }
  | { type: 'result'; landmarks: HandLandmark[] | null; timestampMs: number }
  | { type: 'error'; message: string };
