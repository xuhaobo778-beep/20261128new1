import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { GestureClassifier } from './GestureClassifier';
import type { GestureFrameResult, HandLandmark, WorkerOutMessage } from './GestureTypes';

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export interface GestureCallbacks {
  onFrame: (result: GestureFrameResult) => void;
  onStatus: (text: string) => void;
}

/**
 * 摄像头与 MediaPipe 手势控制器：
 * - 优先在 Web Worker 中独立推理，彻底解耦渲染帧率与摄像头推理
 * - 若浏览器不支持 Worker 推理则自动平滑回退主线程节流推理
 * - 摄像头不可用/拒绝权限/非 HTTPS 环境时给出清晰提示，不影响其他交互
 */
export class GestureController {
  private videoEl: HTMLVideoElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private classifier = new GestureClassifier();
  private callbacks: GestureCallbacks;

  private stream: MediaStream | null = null;
  private worker: Worker | null = null;
  private fallbackLandmarker: HandLandmarker | null = null;
  private useWorker = false;
  private running = false;
  private busy = false;
  private targetFps = 18;
  private loopTimer: number | null = null;

  constructor(videoEl: HTMLVideoElement, overlayCanvas: HTMLCanvasElement, callbacks: GestureCallbacks) {
    this.videoEl = videoEl;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d')!;
    this.callbacks = callbacks;
  }

  isRunning(): boolean {
    return this.running;
  }

  setTargetFps(fps: number): void {
    this.targetFps = Math.max(8, Math.min(25, fps));
  }

  async start(): Promise<{ ok: boolean; error?: string }> {
    if (this.running) return { ok: true };

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const isHttpRemote =
        window.location.protocol === 'http:' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1';
      return {
        ok: false,
        error: isHttpRemote
          ? '浏览器安全策略要求摄像头在 HTTPS 或 localhost 下开启；当前可用鼠标、触屏和快捷键完整体验！'
          : '当前浏览器不支持摄像头接口，可直接使用鼠标、触屏与键盘控制。',
      };
    }

    this.callbacks.onStatus('正在请求摄像头权限…');

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: 'user',
        },
        audio: false,
      });
      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();
    } catch {
      this.stop();
      return {
        ok: false,
        error: '未获取到摄像头权限或未检测到摄像头，你仍可通过鼠标、触屏与快捷键畅玩。',
      };
    }

    this.callbacks.onStatus('正在加载手势识别模型…');

    const base = new URL('./', window.location.href).href;
    const wasmBaseUrl = `${base}mediapipe/wasm`;
    const modelAssetUrl = `${base}mediapipe/hand_landmarker.task`;

    const workerOk = await this.tryInitWorker(wasmBaseUrl, modelAssetUrl);
    if (!workerOk) {
      const mainOk = await this.tryInitMainThread(wasmBaseUrl, modelAssetUrl);
      if (!mainOk) {
        this.stop();
        return {
          ok: false,
          error: '手势模型加载失败，请检查网络或刷新重试；已自动保留鼠标/触屏交互。',
        };
      }
    }

    this.classifier.reset();
    this.running = true;
    this.busy = false;
    this.callbacks.onStatus('等待识别手势…');
    this.scheduleNextInference();
    return { ok: true };
  }

  private tryInitWorker(wasmBaseUrl: string, modelAssetUrl: string): Promise<boolean> {
    if (typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined') {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = (val: boolean) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };

      try {
        const w = new Worker(new URL('./GestureWorker.ts', import.meta.url), { type: 'module' });
        const timeout = window.setTimeout(() => {
          w.terminate();
          done(false);
        }, 12000);

        w.onmessage = (e: MessageEvent<WorkerOutMessage>) => {
          const msg = e.data;
          if (msg.type === 'ready') {
            clearTimeout(timeout);
            this.worker = w;
            this.useWorker = true;
            done(true);
            return;
          }
          if (msg.type === 'error') {
            clearTimeout(timeout);
            w.terminate();
            done(false);
            return;
          }
          if (msg.type === 'result') {
            this.busy = false;
            this.handleRawLandmarks(msg.landmarks, msg.timestampMs);
          }
        };

        w.onerror = () => {
          clearTimeout(timeout);
          w.terminate();
          done(false);
        };

        w.postMessage({ type: 'init', wasmBaseUrl, modelAssetUrl });
      } catch {
        done(false);
      }
    });
  }

  private async tryInitMainThread(wasmBaseUrl: string, modelAssetUrl: string): Promise<boolean> {
    try {
      const vision = await FilesetResolver.forVisionTasks(wasmBaseUrl);
      this.fallbackLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: modelAssetUrl, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      });
      this.useWorker = false;
      return true;
    } catch {
      return false;
    }
  }

  private scheduleNextInference(): void {
    if (!this.running) return;
    const interval = Math.round(1000 / this.targetFps);
    this.loopTimer = window.setTimeout(() => {
      this.runInferenceTick().finally(() => {
        if (this.running) this.scheduleNextInference();
      });
    }, interval);
  }

  private async runInferenceTick(): Promise<void> {
    if (!this.running || this.busy || this.videoEl.readyState < 2) return;
    const nowMs = performance.now();

    if (this.useWorker && this.worker) {
      this.busy = true;
      try {
        const bitmap = await createImageBitmap(this.videoEl);
        this.worker.postMessage({ type: 'frame', bitmap, timestampMs: nowMs }, [bitmap]);
      } catch {
        this.busy = false;
      }
    } else if (this.fallbackLandmarker) {
      try {
        const res = this.fallbackLandmarker.detectForVideo(this.videoEl, nowMs);
        const firstHand = res.landmarks && res.landmarks.length > 0 ? res.landmarks[0] : null;
        this.handleRawLandmarks(firstHand, nowMs);
      } catch {
        this.handleRawLandmarks(null, nowMs);
      }
    }
  }

  private handleRawLandmarks(landmarks: HandLandmark[] | null, timestampMs: number): void {
    if (!this.running) return;
    const result = this.classifier.process(landmarks, timestampMs);
    this.drawHandSkeleton(result.landmarks);
    this.callbacks.onFrame(result);
  }

  private drawHandSkeleton(landmarks: HandLandmark[] | null): void {
    const w = this.overlayCanvas.width;
    const h = this.overlayCanvas.height;
    this.overlayCtx.clearRect(0, 0, w, h);
    if (!landmarks) return;

    // 镜像坐标绘制 21 点手部骨骼
    this.overlayCtx.strokeStyle = 'rgba(244, 210, 139, 0.85)';
    this.overlayCtx.lineWidth = 1.8;
    for (let i = 0; i < HAND_CONNECTIONS.length; i++) {
      const [a, b] = HAND_CONNECTIONS[i];
      const pa = landmarks[a];
      const pb = landmarks[b];
      this.overlayCtx.beginPath();
      this.overlayCtx.moveTo((1 - pa.x) * w, pa.y * h);
      this.overlayCtx.lineTo((1 - pb.x) * w, pb.y * h);
      this.overlayCtx.stroke();
    }

    this.overlayCtx.fillStyle = '#e85d56';
    for (let i = 0; i < landmarks.length; i++) {
      const p = landmarks[i];
      this.overlayCtx.beginPath();
      this.overlayCtx.arc((1 - p.x) * w, p.y * h, i === 4 || i === 8 ? 3.4 : 2.1, 0, Math.PI * 2);
      this.overlayCtx.fill();
    }
  }

  stop(): void {
    this.running = false;
    this.busy = false;
    if (this.loopTimer !== null) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.videoEl.srcObject = null;
    this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);

    if (this.worker) {
      this.worker.postMessage({ type: 'dispose' });
      this.worker.terminate();
      this.worker = null;
    }
    if (this.fallbackLandmarker) {
      this.fallbackLandmarker.close();
      this.fallbackLandmarker = null;
    }
    this.classifier.reset();
  }
}
