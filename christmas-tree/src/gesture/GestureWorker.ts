import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { WorkerInMessage, WorkerOutMessage } from './GestureTypes';

let landmarker: HandLandmarker | null = null;

function post(msg: WorkerOutMessage): void {
  self.postMessage(msg);
}

self.onmessage = async (event: MessageEvent<WorkerInMessage>) => {
  const data = event.data;

  if (data.type === 'init') {
    try {
      const vision = await FilesetResolver.forVisionTasks(data.wasmBaseUrl);
      try {
        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: data.modelAssetUrl,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      } catch {
        // 部分设备 Worker 无 WebGL 上下文时自动退回 CPU 推理，仍不阻塞主线程渲染
        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: data.modelAssetUrl,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });
      }
      post({ type: 'ready' });
    } catch (err) {
      post({
        type: 'error',
        message: err instanceof Error ? err.message : 'MediaPipe Worker 初始化失败',
      });
    }
    return;
  }

  if (data.type === 'frame') {
    const { bitmap, timestampMs } = data;
    try {
      if (!landmarker) {
        bitmap.close();
        return;
      }
      const res = landmarker.detectForVideo(bitmap, timestampMs);
      bitmap.close();
      const firstHand = res.landmarks && res.landmarks.length > 0 ? res.landmarks[0] : null;
      post({ type: 'result', landmarks: firstHand, timestampMs });
    } catch {
      bitmap.close();
      post({ type: 'result', landmarks: null, timestampMs });
    }
    return;
  }

  if (data.type === 'dispose') {
    if (landmarker) {
      landmarker.close();
      landmarker = null;
    }
  }
};
