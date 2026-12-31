import type { Layout } from '../../sim/aquarium/layout.ts';
import { DOOR_DEPTH, WALL_WIDTH } from '../../sim/aquarium/map.ts';
import { BUNK } from '../../sim/furniture/index.ts';
import { CHANGE } from '../../sim/residents/changing.ts';
import { jumpSpin } from '../mechanisms/closetVisit.ts';
import { isInToilet } from '../mechanisms/toilets.ts';
import { isRunningInWheel, wheelSide } from '../mechanisms/wheels.ts';
import { lightAt, LIGHT_SIZE } from '../scenery/roomLights.ts';
import { floorY } from '../scenery/rooms.ts';
import { isLying, isTravelling } from './characters.ts';
import { figureOf } from './poses/index.ts';
import type { ResidentMotion } from './ResidentMotion.ts';
import { blendPose, faceOf, modelClip, POSE_SIZE, samplePose, type ModelClip } from './skeleton.ts';
import { isAsleep } from './snore.ts';
import { workYaw } from './work.ts';

/** Duração da passagem de uma animação para outra, em milissegundos. */
const FADE = 260;
/** Rapidez do giro do corpo e da mudança de luz entre uma sala e outra. */
const TURN = 110;
/** Para dar as costas à cama ou à escada, sem pressa. */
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
  /** Meio do cano em que está ou por onde passa, ou o do banheiro. O que eles escondem aparece como sombra. */
  shaft: number | null = null;
  selected = false;
  private clip: ModelClip | null = null;
  /** Pose de quando a animação mudou, de onde a nova parte. */
  private readonly from = new Float32Array(POSE_SIZE);
  private changedAt = 0;

  constructor(readonly motion: ResidentMotion, private readonly layout: Layout) {}

  get resident() {
    return this.motion.resident;
  }

  get asleep(): boolean {
    return this.clip !== null && isAsleep(this.clip);
  }

  get riding(): boolean {
    // A mesma pose serve para quem espera o armário e para quem está à toa, que têm chão embaixo.
    const { state, activity } = this.resident;
    return (
      this.clip === 'ride' &&
      state !== 'waiting' &&
      !(state === 'doing' && (activity === 'idle' || activity === 'cook' || activity === 'eat'))
    );
  }

  /** Altura do que está embaixo dele, o piso ou o colchão: é onde a sombra cai. */
  get ground(): number {
    const { height, depth, floor, resident, inWheel } = this.motion;
    if (inWheel) return floorY(floor) - height;
    // No salto da troca de roupa, a sombra continua no piso
    const onBed = height > 0 && depth > BUNK.front && this.clip !== 'change';
    return floorY(floor) - (onBed ? BUNK.height + (resident.climbed > 0 ? BUNK.rise : 0) : 0);
  }

  /** Atualiza tudo, uma vez por quadro. Fora da tela, não gasta nada. */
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
    this.shaft = isInToilet(this.resident, motion.depth)
      ? this.resident.targetX
      : (this.layout.elevatorAt(motion.x, Math.round(motion.floor), WALL_WIDTH)?.x ?? null);
    this.turn(fresh ? Infinity : delta);
    this.animate(now, fresh);
    this.receiveLight(fresh ? Infinity : delta);
  }

  /** Vira aos poucos para onde anda. No trabalho, para o que está fazendo. Nas outras ações fica de frente. */
  private turn(delta: number): void {
    const { clip, cycle, resident } = this.motion;
    const seconds = clip === 'change' ? cycle * CHANGE.seconds : 0;
    if (seconds > CHANGE.jump.from) {
      // No ar, o giro é exato: com atraso, ele terminaria torto.
      this.yaw = Math.PI + jumpSpin(seconds);
      return;
    }
    // Na escada e diante do armário, fica de costas para o vidro.
    const work = workYaw(resident);
    let goal = clip === 'climb' || clip === 'change' ? Math.PI : 0;
    if (isRunningInWheel(resident)) goal = wheelSide(resident) * (Math.PI / 2 - 0.14);
    else if (work !== null) goal = work;
    else if (isTravelling(clip)) {
      const dx = resident.x - resident.previousX;
      const inward = resident.depth - resident.previousDepth;
      const heading = dx === 0 && inward === 0 ? this.yaw : Math.atan2(dx, -inward);
      // Só um pouco menos que o caminho, para o rosto aparecer. Mais que isso, anda de lado.
      goal = dx === 0 && inward === 0 ? heading : heading - 0.14 * Math.sin(heading);
    }
    // Pelo lado mais curto.
    const away = ((goal - this.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    this.yaw += away * (1 - Math.exp(-delta / (isLying(clip) || clip === 'climb' ? TURN_TO_LIE : TURN)));
  }

  /** Calcula a pose de agora, misturada com a anterior quando a animação acabou de mudar. */
  private animate(now: number, fresh: boolean): void {
    const { motion, pose, from } = this;
    const clip = modelClip(motion.clip);
    if (clip !== this.clip) {
      from.set(pose);
      this.clip = clip;
      this.changedAt = fresh ? -Infinity : now;
    }
    samplePose(pose, this.resident.personality, figureOf(this.resident.look), clip, motion.cycle);
    const time = (now - this.changedAt) / FADE;
    if (time < 1) {
      blendPose(pose, from, 1 - time * time * (3 - 2 * time));
    }

    // Pisca a cada poucos segundos.
    const blink = (now / 1000 + this.resident.id * 1.7) % 4.3;
    if (blink < 0.16) faceOf(pose)[0]! *= Math.abs(blink / 0.08 - 1);
  }

  /** A luz do lugar em que ele está. Muda aos poucos de uma sala para outra. */
  private receiveLight(delta: number): void {
    const { layout, x, depth, motion } = this;
    const floor = Math.round(motion.floor);
    const room = layout.roomAt(x, floor);
    if (room) lightAt(target, room, x - room.left - room.width / 2, motion.height, depth);
    else lightAt(target, null, x - (layout.elevatorAt(x, floor)?.x ?? x), 0, depth - DOOR_DEPTH);
    const ease = 1 - Math.exp(-delta / LIGHT);
    for (let i = 0; i < LIGHT_SIZE; i++) this.light[i]! += (target[i]! - this.light[i]!) * ease;
  }
}
