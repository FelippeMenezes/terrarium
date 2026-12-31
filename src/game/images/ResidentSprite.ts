import type Phaser from 'phaser';
import type { Look } from '../../sim/types.ts';
import { isRunningInWheel, wheelSide } from '../mechanisms/wheels.ts';
import { CHARACTER_SCALE, type Clip, CLIPS, frameAt, FRAME_WIDTH, isLying, lieFrame, lieLift, ORIGIN_Y } from '../residents/characters.ts';
import type { ResidentMotion } from '../residents/ResidentMotion.ts';
import { workYaw } from '../residents/work.ts';
import { floorY } from '../scenery/rooms.ts';
import { cropToPlace } from './crop.ts';

/** Duração da fusão entre uma animação e outra, em milissegundos. */
const FADE = 150;
/** Ao inverter a direção, passa este tempo de frente: ninguém vira do avesso num instante. */
const TURN = 120;

/** A animação de frente que se mostra no meio dessa volta. */
const FACING: Partial<Record<Clip, Clip>> = { walk: 'toward', run: 'runToward', carry: 'carryToward' };

/** Na cama, na escada e diante do armário, o desenho nunca é espelhado: ninguém troca de lado ali. */
const FIXED: Clip[] = ['lie', 'lieSide', 'sleep', 'sleepSide', 'climb', 'change'];

/** `drop`: quanto a foto desce, para descontar lieLift. */
interface Drawn { frame: number; flipX: boolean; drop: number }

/** Um Red desenhado com imagens. Ver ResidentSprites. */
export class ResidentSprite {
  readonly image: Phaser.GameObjects.Image;
  /** Tamanho na tela, conforme a distância: 1 = junto ao vidro. */
  scale = 1;
  /** Altura da borda do piso, quando ela pode esconder o Red. */
  edge: number | null = null;

  /** Segunda imagem, com a pose anterior, só enquanto há fusão. */
  private ghost: Phaser.GameObjects.Image | null = null;
  private previous: Drawn | null = null;
  private last: Drawn | null = null;
  /** A animação da foto mostrada, e o quadro dela. */
  clip: Clip | null = null;
  private changedAt = 0;
  private turnedAt = -Infinity;
  private facesLeft = false;

  constructor(
    private readonly scene: Phaser.Scene, private readonly motion: ResidentMotion,
    /** O visual fotografado, que pode não ser ainda o que a simulação já trocou. */
    public look: Look, sheet: string,
  ) {
    this.image = scene.add.image(0, 0, sheet, 0).setOrigin(0.5, ORIGIN_Y);
  }

  /** Troca de roupa, sem fusão com a anterior: acontece no meio do giro, e nem se percebe. */
  wear(look: Look, sheet: string): void {
    this.look = look;
    this.previous = null;
    this.last = null;
    this.image.setTexture(sheet, this.image.frame.name);
    this.ghost?.setTexture(sheet, this.image.frame.name);
  }

  /** Devolve false, sem gastar mais nada, quando o Red está fora da tela. */
  update(selected: boolean): boolean {
    const { image, motion } = this;
    this.ghost?.setVisible(false);
    image.setVisible(motion.visible);
    if (!motion.visible) {
      this.previous = null;
      this.last = null;
      return false;
    }
    const { depth, screen: { x, y, scale } } = motion;
    this.scale = scale;
    this.edge = depth > 0 ? floorY(motion.floor) : null;
    // Quem está mais perto do vidro cobre quem está atrás. No empate, ganha o selecionado.
    image.setDepth(10 - depth / 100 + (selected ? 0.002 : 0));

    const now = this.scene.time.now;
    this.face(now);
    const turning = now - this.turnedAt < TURN;
    const clip = (turning && FACING[motion.clip]) || motion.clip;
    const lying = isLying(clip) ? lieFrame(clip, motion.cycle) : null;
    const frame = lying ? lying.frame : CLIPS[clip].start + frameAt(clip, motion.cycle);
    if (clip !== this.clip) {
      this.clip = clip;
      this.previous = this.last;
      this.changedAt = now;
    } else if (now - this.changedAt >= FADE) {
      this.previous = null;
    }

    image.setFrame(frame).setFlipX(this.facesLeft && !FIXED.includes(clip));
    const drop = lying ? lieLift(lying.time) * CHARACTER_SCALE * scale : 0;
    image.setPosition(x, y + drop).setScale((FRAME_WIDTH * CHARACTER_SCALE * scale) / image.width);
    cropToPlace(image, this.motion.screen, this.edge);
    if (this.previous) this.drawGhost(this.previous, y, 1 - (now - this.changedAt) / FADE);
    this.last = { frame, flipX: image.flipX, drop };
    return true;
  }

  /** Decide para que lado ele olha, e anota quando virou. */
  private face(now: number): void {
    const { resident } = this.motion;
    const way = isRunningInWheel(resident) ? wheelSide(resident) : workYaw(resident) ?? resident.x - resident.previousX;
    if (way === 0 || way < 0 === this.facesLeft) return;
    this.facesLeft = way < 0;
    this.turnedAt = now;
  }

  /** A pose anterior, cada vez mais transparente, por cima da nova. */
  private drawGhost({ frame, flipX, drop }: Drawn, y: number, alpha: number): void {
    const { image } = this;
    const ghost = this.ghost ??= this.scene.add.image(0, 0, image.texture.key).setOrigin(0.5, ORIGIN_Y);
    ghost.setFrame(frame).setFlipX(flipX).setAlpha(alpha).setVisible(true);
    ghost.setPosition(image.x, y + drop).setScale(image.scaleX).setDepth(image.depth + 0.0005);
    cropToPlace(ghost, this.motion.screen, this.edge);
  }
}
