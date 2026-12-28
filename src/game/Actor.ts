import { BEDS, DOOR_DEPTH, ELEVATORS, FLOORS, ROOM_WIDTH, ROOMS, ROOMS_PER_FLOOR, SHAFT_WIDTH } from '../sim/map';
import { lightAt, LIGHT_SIZE } from './roomLights';
import { floorY } from './rooms';
import type { ResidentMotion } from './ResidentMotion';
import { blendPose, faceOf, POSE_SIZE, samplePose, type ModelClip } from './skeleton';

/** Duração da passagem de uma animação para outra, em milissegundos. */
const FADE = 260;
/** Rapidez do giro do corpo e da mudança de luz entre uma sala e outra. */
const TURN = 110;
/** Para dar as costas à cama, sem pressa. */
const TURN_TO_LIE = 190;
const LIGHT = 220;
const TAU = Math.PI * 2;

const target = new Float32Array(LIGHT_SIZE);

/** Um Red na cena 3D: lugar, giro, pose e a luz que recebe. */
export class Actor {
  readonly pose = new Float32Array(POSE_SIZE);
  readonly light = new Float32Array(LIGHT_SIZE);
  x = 0;
  /** Altura dos pés no mapa, para baixo, como no Phaser. */
  y = 0;
  depth = 0;
  yaw = 0;
  /** Meio do cano em que está ou por onde passa. */
  shaft: number | null = null;
  selected = false;
  private clip: ModelClip | null = null;
  /** Pose de quando a animação mudou, de onde a nova parte. */
  private readonly from = new Float32Array(POSE_SIZE);
  private changedAt = 0;

  constructor(readonly motion: ResidentMotion) {}

  get resident() {
    return this.motion.resident;
  }

  get asleep(): boolean {
    return this.clip === 'sleep';
  }

  get riding(): boolean {
    return this.clip === 'ride';
  }

  /** Altura do que está embaixo dele, o piso ou o colchão: é onde a sombra cai. */
  get ground(): number {
    const { height, depth, floor } = this.motion;
    return floorY(floor) - (height > 0 && depth > BEDS.front ? BEDS.height : 0);
  }

  update(delta: number, now: number): void {
    const { motion } = this;
    if (!motion.visible) {
      // Ao voltar para a tela, começa do zero, sem fusão.
      this.clip = null;
      return;
    }
    const fresh = this.clip === null;
    this.x = motion.x;
    this.y = floorY(motion.floor) - motion.height;
    this.depth = motion.depth;
    this.shaft = ELEVATORS.find((x) => Math.abs(x - this.x) < SHAFT_WIDTH * 0.75) ?? null;
    this.turn(fresh ? Infinity : delta);
    this.animate(now, fresh);
    this.receiveLight(fresh ? Infinity : delta);
  }

  /** Vira aos poucos para onde anda. Nas outras ações fica de frente. */
  private turn(delta: number): void {
    const { clip, resident } = this.motion;
    let goal = 0;
    if (clip === 'walk' || clip === 'away' || clip === 'toward') {
      const dx = resident.x - resident.previousX;
      const inward = resident.depth - resident.previousDepth;
      const heading = dx === 0 && inward === 0 ? this.yaw : Math.atan2(dx, -inward);
      // De lado, vira um pouco menos que o caminho: assim o rosto aparece.
      goal = dx === 0 && inward === 0 ? heading : heading - 0.42 * Math.sin(heading);
    }
    // Pelo lado mais curto.
    const away = ((goal - this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    this.yaw += away * (1 - Math.exp(-delta / (clip === 'lie' ? TURN_TO_LIE : TURN)));
  }

  private animate(now: number, fresh: boolean): void {
    const { motion, pose, from } = this;
    // De costas e de frente é o mesmo andar: quem muda é o giro.
    const clip = motion.clip === 'away' || motion.clip === 'toward' ? 'walk' : motion.clip;
    if (clip !== this.clip) {
      from.set(pose);
      this.clip = clip;
      this.changedAt = fresh ? -Infinity : now;
    }
    samplePose(pose, this.resident.personality, clip, motion.cycle);
    const time = (now - this.changedAt) / FADE;
    if (time < 1) blendPose(pose, from, 1 - time * time * (3 - 2 * time));

    // Pisca a cada poucos segundos.
    const blink = (now / 1000 + this.resident.id * 1.7) % 4.3;
    if (blink < 0.16) faceOf(pose)[0]! *= Math.abs(blink / 0.08 - 1);
  }

  private receiveLight(delta: number): void {
    const stride = ROOM_WIDTH + SHAFT_WIDTH;
    const column = Math.min(ROOMS_PER_FLOOR - 1, Math.max(0, Math.floor(this.x / stride)));
    const floor = Math.min(FLOORS - 1, Math.round(this.motion.floor));
    const room = ROOMS[floor * ROOMS_PER_FLOOR + column]!;
    const inside = this.x - room.left;
    if (inside > ROOM_WIDTH) lightAt(target, 'shaft', inside - ROOM_WIDTH - SHAFT_WIDTH / 2, 0, this.depth - DOOR_DEPTH);
    else lightAt(target, room.activity, inside - ROOM_WIDTH / 2, this.motion.height, this.depth);
    const ease = 1 - Math.exp(-delta / LIGHT);
    for (let i = 0; i < LIGHT_SIZE; i++) this.light[i]! += (target[i]! - this.light[i]!) * ease;
  }
}
