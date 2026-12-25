/** What can be chosen for a video, and what is told while it renders. */
export type Resolution = 720 | 1080 | 1440 | 2160;

export interface RenderSettings {
  height: Resolution;
  fps: 30 | 60;
  /** Swing the camera slowly around the robot over the take. */
  orbit: boolean;
  /** Draw the tool path as a tube. */
  path: boolean;
  /** Robot name and trajectory time in the corner. */
  timecode: boolean;
}

export interface RenderProgress {
  frame: number;
  frames: number;
  /** The frame as encoded; shown while rendering. */
  preview: HTMLCanvasElement;
  label: string;
}
