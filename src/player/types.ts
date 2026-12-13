import type { PlayerIntroStateSnapshot } from "./intro";
import type { Vec2Like } from "./math";

export type PlayerState = "normal" | "climb" | "dash" | "intro_start" | "intro_respawn";

export type PlayerSweatState = "idle" | "still" | "climb" | "danger" | "jump";

export interface InputState {
  x: number;
  y: number;
  aimX: number;
  aimY: number;
  jump: boolean;
  jumpPressed: boolean;
  jumpPressBufferTime?: number;
  jumpReleased: boolean;
  dash: boolean;
  dashPressed: boolean;
  dashPressBufferTime?: number;
  crouchDash: boolean;
  crouchDashPressed: boolean;
  grab: boolean;
}

export type PlayerEffectType =
  | "bounce"
  | "dash_begin"
  | "dash_drift"
  | "dash_trail"
  | "super"
  | "hyper"
  | "wavedash"
  | "ultra"
  | "jump"
  | "wall_jump"
  | "dash_start"
  | "wall_bounce"
  | "land"
  | "respawn_pop";

type DashCenterEffect = "dash_begin" | "dash_start" | "dash_drift";

export type PlayerEffect = (
  | { type: DashCenterEffect; dashCenter: Readonly<Vec2Like> }
  | { type: Exclude<PlayerEffectType, DashCenterEffect> }
) & {
  dirX?: number;
  dirY?: number;
  shakeDirection?: Readonly<Vec2Like>;
  wallDir?: number;
  impact?: number;
  extended?: boolean;
  reverse?: boolean;
  dashColor?: number;
  trailX?: number;
  trailY?: number;
  trailDrawW?: number;
  trailDrawH?: number;
  trailCrouched?: boolean;
};

export interface PlayerSnapshot {
  x: number;
  y: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  centerX: number;
  centerY: number;
  vx: number;
  vy: number;
  state: PlayerState;
  facing: 1 | -1;
  onGround: boolean;
  wallDir: number;
  wallDustDir: number;
  dashesLeft: number;
  hairColor: number;
  sweatState: PlayerSweatState;
  isTired: boolean;
  stamina: number;
  hitboxW: number;
  drawW: number;
  hitboxH: number;
  drawH: number;
  isCrouched: boolean;
  isFastFalling: boolean;
  dead: boolean;
  justRespawned: boolean;
  inControl: boolean;
  intro: PlayerIntroStateSnapshot | null;
}
