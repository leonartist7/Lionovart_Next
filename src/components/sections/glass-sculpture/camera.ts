export const DEFAULT_YAW = 0.13;
export const DEFAULT_PITCH = 0.07;
export const DEFAULT_RADIUS = 3.05;

const MIN_PITCH = -0.25;
const MAX_PITCH = 0.25;
const MIN_RADIUS = 2.8;
const MAX_RADIUS = 3.8;

export interface CameraState {
  readonly yaw: number;
  readonly pitch: number;
  readonly radius: number;
}

export function cameraState(yaw: number, pitch: number, radius: number): CameraState {
  return {
    yaw,
    pitch: clampPitch(pitch),
    radius: clampRadius(radius),
  };
}

export function clampPitch(value: number): number {
  return Math.max(MIN_PITCH, Math.min(MAX_PITCH, value));
}

export function clampRadius(value: number): number {
  return Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, value));
}
