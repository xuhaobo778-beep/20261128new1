import { ANIMATION_CONFIG } from '../config/config';
import { clamp } from './AnimationEngine';

export type SceneMode = 'TREE' | 'SCATTER' | 'PHOTO' | 'REBUILD';

export interface StateSnapshot {
  mode: SceneMode;
  /** 0 = 完整圣诞树，1 = 完全散落（中途切换手势从当前实际值无缝继续，绝不重置跳变） */
  scatterProgress: number;
  /** 0 = 无照片聚焦，1 = 照片完全放大居中 */
  photoProgress: number;
  /** 正在推进的方向：1 表示向散落推进，-1 表示向重组推进，0 表示稳定 */
  direction: -1 | 0 | 1;
  focusedPhotoIndex: number;
  previousModeBeforePhoto: 'TREE' | 'SCATTER';
}

type StateChangeListener = (snapshot: StateSnapshot) => void;

export class AnimationStateMachine {
  private mode: SceneMode = 'TREE';
  private scatterProgress = 0;
  private scatterVelocity = 0;
  private targetScatter = 0;

  private photoProgress = 0;
  private targetPhoto = 0;
  private focusedPhotoIndex = -1;
  private previousModeBeforePhoto: 'TREE' | 'SCATTER' = 'TREE';

  private listeners: StateChangeListener[] = [];

  getSnapshot(): StateSnapshot {
    const dir: -1 | 0 | 1 =
      Math.abs(this.targetScatter - this.scatterProgress) < 0.001
        ? 0
        : this.targetScatter > this.scatterProgress
        ? 1
        : -1;
    return {
      mode: this.mode,
      scatterProgress: this.scatterProgress,
      photoProgress: this.photoProgress,
      direction: dir,
      focusedPhotoIndex: this.focusedPhotoIndex,
      previousModeBeforePhoto: this.previousModeBeforePhoto,
    };
  }

  getMode(): SceneMode {
    return this.mode;
  }

  getScatterProgress(): number {
    return this.scatterProgress;
  }

  getPhotoProgress(): number {
    return this.photoProgress;
  }

  getFocusedPhotoIndex(): number {
    return this.focusedPhotoIndex;
  }

  onChange(listener: StateChangeListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((fn) => fn !== listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (let i = 0; i < this.listeners.length; i++) {
      this.listeners[i](snap);
    }
  }

  /**
   * 切换到梦幻散落模式（从当前实际进度平滑加速继续，不重置）
   */
  toScatter(): void {
    if (this.mode === 'PHOTO') {
      this.exitPhoto(false);
    }
    this.targetScatter = 1;
    if (this.mode !== 'SCATTER') {
      this.mode = 'SCATTER';
      this.emit();
    }
  }

  /**
   * 切换到圣诞树重组模式（中途反向打断时无缝减速转向）
   */
  toRebuild(): void {
    if (this.mode === 'PHOTO') {
      this.exitPhoto(false);
    }
    this.targetScatter = 0;
    if (this.scatterProgress > 0.015) {
      if (this.mode !== 'REBUILD') {
        this.mode = 'REBUILD';
        this.emit();
      }
    } else if (this.mode !== 'TREE') {
      this.mode = 'TREE';
      this.emit();
    }
  }

  toggleScatterRebuild(): void {
    if (this.mode === 'PHOTO') {
      this.exitPhoto();
      return;
    }
    if (this.targetScatter > 0.5) {
      this.toRebuild();
    } else {
      this.toScatter();
    }
  }

  enterPhoto(photoIndex: number): void {
    if (photoIndex < 0) return;
    if (this.mode !== 'PHOTO') {
      this.previousModeBeforePhoto = this.targetScatter > 0.5 ? 'SCATTER' : 'TREE';
    }
    this.focusedPhotoIndex = photoIndex;
    this.targetPhoto = 1;
    this.mode = 'PHOTO';
    this.emit();
  }

  exitPhoto(restorePrevious = true): void {
    if (this.mode !== 'PHOTO' && this.targetPhoto === 0) return;
    this.targetPhoto = 0;
    if (restorePrevious) {
      if (this.previousModeBeforePhoto === 'SCATTER') {
        this.targetScatter = 1;
        this.mode = 'SCATTER';
      } else {
        this.targetScatter = 0;
        this.mode = this.scatterProgress > 0.02 ? 'REBUILD' : 'TREE';
      }
      this.emit();
    }
  }

  /**
   * 基于 Delta Time 推进全局状态连续进度（含平滑惯性速率控制）
   */
  update(dt: number): StateSnapshot {
    const safeDt = Math.min(dt, 0.05);

    // 1. 散落 / 重组进度平滑推进（支持中途平滑反转无跳变）
    const diff = this.targetScatter - this.scatterProgress;
    if (Math.abs(diff) > 0.0005 || Math.abs(this.scatterVelocity) > 0.0005) {
      const duration = this.targetScatter > 0.5 ? ANIMATION_CONFIG.scatterDuration : ANIMATION_CONFIG.rebuildDuration;
      const desiredSpeed = clamp(diff * 2.2, -1 / duration, 1 / duration);
      // 惯性速度过渡（避免瞬间改变速度方向）
      const accelLambda = this.targetScatter > 0.5 ? 5.5 : 4.8;
      this.scatterVelocity += (desiredSpeed - this.scatterVelocity) * (1 - Math.exp(-accelLambda * safeDt));
      this.scatterProgress = clamp(this.scatterProgress + this.scatterVelocity * safeDt, 0, 1);

      if (Math.abs(this.targetScatter - this.scatterProgress) < 0.0015 && Math.abs(this.scatterVelocity) < 0.015) {
        this.scatterProgress = this.targetScatter;
        this.scatterVelocity = 0;
        if (this.mode === 'REBUILD' && this.scatterProgress === 0) {
          this.mode = 'TREE';
          this.emit();
        }
      }
    }

    // 2. 照片聚焦平滑过渡
    const photoDiff = this.targetPhoto - this.photoProgress;
    if (Math.abs(photoDiff) > 0.0005) {
      const dur = this.targetPhoto > 0.5 ? ANIMATION_CONFIG.photoFocusDuration : ANIMATION_CONFIG.photoReturnDuration;
      const lambda = 4.6 / dur;
      this.photoProgress += photoDiff * (1 - Math.exp(-lambda * safeDt));
      if (Math.abs(this.targetPhoto - this.photoProgress) < 0.002) {
        this.photoProgress = this.targetPhoto;
        if (this.photoProgress === 0 && this.mode !== 'PHOTO') {
          this.focusedPhotoIndex = -1;
        }
      }
    }

    return this.getSnapshot();
  }
}
