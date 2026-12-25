/** What Pilot offers its bar: who is being driven, its hands, its tool or its flight, and what can be done with them. */
export interface PilotView {
  available(): boolean;
  kind(): 'legs' | 'wheels' | 'arm' | 'flight' | null;
  /** Whether Q and E take it sideways. */
  sideways?(): boolean;
  /** Legs that end in wheels can do either. */
  drives?(): ('legs' | 'wheels')[];
  setDrive?(drive: 'legs' | 'wheels'): void;
  camera: 'chase' | 'pov';
  toggleCamera(): void;
  speed(): number;
  pose: { yaw: number };
  onChange(fn: () => void): void;
  /** Hand moves (humanoids), the one playing, whether something stands in the way, and the contact when it is a robot. */
  actions?(): { id: string; label: string }[];
  play?(id: string): void;
  playing?(): string | null;
  blocked?: boolean;
  blockedBy?: string | null;
  /** Direct hand control (humanoids): which hand, its grip, and what it holds. */
  handState?(): HandReadout | null;
  setHand?(side: 0 | 1): void;
  toggleGrip?(): void;
  restHands?(): void;
  nudge?(dir: [number, number, number] | null): void;
  /** Steering an arm by its tool, bolted down or on a robot that drives. */
  armState?(): ArmReadout | null;
  armGrip?(): void;
  armHome?(): void;
  armDown?(): void;
  armNext?(): void;
  /** Flying an aerial robot. */
  flightState?(): FlightReadout | null;
  flightRestart?(): void;
  flightTakeOff?(): void;
}

export interface HandReadout {
  side: 0 | 1;
  closed: boolean;
  fingers: boolean;
  holding: string | null;
  why?: string | null;
  moved: boolean;
  runs?: string;
  running?: boolean;
  far?: boolean;
}

export interface ArmReadout {
  grips: boolean;
  closed: boolean;
  holding: string | null;
  loose: boolean;
  steel?: boolean;
  why?: string | null;
  built?: boolean;
  holds: boolean;
  down?: boolean;
  arms: number;
  runs?: string;
  running?: boolean;
  far?: boolean;
  stop: string | null;
  dragging: boolean;
  base: boolean;
}

export interface FlightReadout {
  wing: boolean;
  camera: 'chase' | 'onboard';
  speed: number;
  height: number;
  heading: number;
  throttle: number | null;
  phase: 'grounded' | 'lifting' | 'landing' | 'flying';
  gate: number;
  gates: number;
  lap: number | null;
  last: number | null;
  best: number | null;
  note: string | null;
}
