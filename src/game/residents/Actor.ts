import type { Layout } from '../../sim/aquarium/layout.ts';
import { DOOR_DEPTH, WALL_WIDTH } from '../../sim/aquarium/map.ts';
import type { Mood } from '../../sim/residents/mood.ts';
import { isInToilet } from '../mechanisms/toilets.ts';
import { isRunningInWheel, wheelSide } from '../mechanisms/wheels.ts';
import { lightAt, LIGHT_SIZE } from '../scenery/roomLights.ts';
import { floorY } from '../scenery/rooms.ts';
import { isTravelling } from './characters.ts';
import type { WeaponId } from '../../sim/residents/weapons.ts';
import { figureOf, WEAPON_IN } from './poses/index.ts';
import type { ResidentMotion } from './ResidentMotion.ts';
import { blendPose, faceOf, modelClip, POSE_SIZE, samplePose, showGrin, type ModelClip } from './skeleton.ts';
import { workYaw } from './work.ts';

/** Duração da passagem de uma animação para outra, em milissegundos. */
const FADE = 260;
/** Rapidez do giro do corpo e da mudança de luz entre uma sala e outra. */
const TURN = 110;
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
  /** O jeito da última pose. */
  mood: Mood = 'healthy';
  /** A última arma que teve nas mãos. Continua valendo enquanto ela some, na passagem para outra animação. */
  weapon: WeaponId | null = null;
  /** Pose de quando a animação mudou, de onde a nova parte. */
  private readonly from = new Float32Array(POSE_SIZE);
  private changedAt = 0;

  constructor(readonly motion: ResidentMotion, private readonly layout: Layout) {}

  get resident() {
    return this.motion.resident;
  }

  /** Está parado dentro do elevador, sem chão embaixo. A pose é a mesma de quem está à toa em uma sala. */
  get riding(): boolean {
    const { state, activity } = this.resident;
    return (
      this.clip === 'ride' &&
      !(state === 'doing' && (activity === 'idle' || activity === 'bedroom' || activity === 'cook' || activity === 'eat' || activity === 'storage' || activity === 'clinic' || activity === 'lab' || activity === 'factory' || activity === 'atelier' || activity === 'gym' || activity === 'range' || activity === 'cardio' || activity === 'circuit'))
    );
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
    const { clip, resident } = this.motion;
    const work = workYaw(resident);
    let goal = 0;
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
    this.yaw += away * (1 - Math.exp(-delta / TURN));
  }

  /** Calcula a pose de agora, misturada com a anterior quando a animação ou o jeito acabou de mudar. */
  private animate(now: number, fresh: boolean): void {
    const { motion, pose, from } = this;
    const clip = modelClip(motion.clip);
    if (clip !== this.clip || motion.mood !== this.mood) {
      from.set(pose);
      this.clip = clip;
      this.weapon = WEAPON_IN[clip] ?? this.weapon;
      this.mood = motion.mood;
      this.changedAt = fresh ? -Infinity : now;
    }
    samplePose(pose, this.mood, figureOf(this.resident.look), clip, motion.cycle, this.resident.look.pregnant);
    showGrin(pose, this.resident.look.grin, clip, this.mood);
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
