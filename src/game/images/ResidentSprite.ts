import type Phaser from 'phaser';
import type { EnergyMood } from '../../sim/residents/mood.ts';
import type { Look } from '../../sim/types.ts';
import { isRunningInWheel, wheelSide } from '../mechanisms/wheels.ts';
import {
  CHARACTER_SCALE, type Clip, CLIPS, EXTRA_PARTS, frameAt, FRAME_WIDTH, isExtra, ORIGIN_Y, partHas, type SheetPart,
} from '../residents/characters.ts';
import type { ResidentMotion } from '../residents/ResidentMotion.ts';
import { workYaw } from '../residents/work.ts';
import { WORK_YAW } from '../residents/poses/index.ts';
import { floorY } from '../scenery/rooms.ts';
import { cropToPlace } from './crop.ts';

/** Duração da fusão entre uma animação e outra, em milissegundos. */
const FADE = 150;
/** Ao inverter a direção, passa este tempo de frente: ninguém vira do avesso num instante. */
const TURN = 120;

/** A animação de frente que se mostra no meio dessa volta. */
const FACING: Partial<Record<Clip, Clip>> = { walk: 'toward', run: 'runToward', carry: 'carryToward' };
/**
 * A foto já saiu virada para a esquerda? As outras são tiradas para a direita e espelhadas. No depósito, espelhar poria a mão
 * longe do puxador.
 */
const isShotLeft = (clip: Clip) => ((WORK_YAW as Partial<Record<Clip, number>>)[clip] ?? 0) < 0;

/** As folhas de fotos de um visual: ver SheetPart. São os nomes das texturas. */
export interface Sheets {
  common: string;
  /** A do jeito que vem da energia, e qual é ele. */
  energy: { mood: EnergyMood; key: string };
  /** A de quem trabalha contrariado. null: não foi preciso, ou ainda não está pronta. */
  dissatisfied: string | null;
  /** A do casal no quarto. Também só chega quando é preciso. */
  romance: string | null;
  /** As de quem trabalha no depósito, no ambiente clínico ou no laboratório, e a da mesa dos dois primeiros, também. */
  storage: string | null;
  clinic: string | null;
  lab: string | null;
  desk: string | null;
  /** A da fábrica de armas. */
  factory: string | null;
  /** E a do ateliê. */
  atelier: string | null;
  /** As dos exercícios, na academia. Idem. */
  gym: string | null;
  range: string | null;
  cardio: string | null;
  circuit: string | null;
}

/** Uma foto já mostrada. */
interface Drawn { sheet: string; frame: number; flipX: boolean }

/** Põe esta foto na imagem. Trocar de folha custa mais que trocar de quadro: só quando é outra. */
function show(image: Phaser.GameObjects.Image, sheet: string, frame: number): void {
  if (image.texture.key === sheet) image.setFrame(frame);
  else image.setTexture(sheet, frame);
}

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
  /** A folha de que essa foto saiu. */
  part: SheetPart = 'common';
  private changedAt = 0;
  private turnedAt = -Infinity;
  private facesLeft = false;

  constructor(
    private readonly scene: Phaser.Scene, private readonly motion: ResidentMotion,
    public look: Look, public sheets: Sheets,
  ) {
    this.image = scene.add.image(0, 0, sheets.common, CLIPS.dangle.start).setOrigin(0.5, ORIGIN_Y);
  }

  /** De que folha sai esta animação. Se a do insatisfeito ainda não chegou, vale a do jeito normal dele. */
  private partFor(clip: Clip): SheetPart {
    if (this.motion.mood === 'dissatisfied' && this.sheets.dissatisfied && partHas('dissatisfied', clip)) return 'dissatisfied';
    const extra = EXTRA_PARTS.find((part) => partHas(part, clip));
    if (extra) return extra;
    const { mood } = this.sheets.energy;
    return partHas(mood, clip) ? mood : 'common';
  }

  /** A textura de uma folha. */
  private textureOf(part: SheetPart): string {
    if (part === 'common') return this.sheets.common;
    if (isExtra(part)) return this.sheets[part]!;
    return part === 'dissatisfied' ? this.sheets.dissatisfied! : this.sheets.energy.key;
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
    let clip = (turning && FACING[motion.clip]) || motion.clip;
    // Até a folha do casal, do depósito, do ambiente clínico, do laboratório ou da mesa chegar, espera em pé
    const wanted = this.partFor(clip);
    if (isExtra(wanted) && !this.sheets[wanted]) clip = 'ride';
    const frame = CLIPS[clip].start + frameAt(clip, motion.cycle);
    const part = this.partFor(clip);
    if (clip !== this.clip || part !== this.part) {
      this.clip = clip;
      this.part = part;
      this.previous = this.last;
      this.changedAt = now;
    } else if (now - this.changedAt >= FADE) {
      this.previous = null;
    }

    const sheet = this.textureOf(part);
    show(image, sheet, frame);
    image.setFlipX(this.facesLeft && !isShotLeft(clip));
    image.setPosition(x, y).setScale((FRAME_WIDTH * CHARACTER_SCALE * scale) / image.width);
    cropToPlace(image, this.motion.screen, this.edge);
    if (this.previous) this.drawGhost(this.previous, y, 1 - (now - this.changedAt) / FADE);
    this.last = { sheet, frame, flipX: image.flipX };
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
  private drawGhost({ sheet, frame, flipX }: Drawn, y: number, alpha: number): void {
    const { image } = this;
    const ghost = this.ghost ??= this.scene.add.image(0, 0, sheet).setOrigin(0.5, ORIGIN_Y);
    show(ghost, sheet, frame);
    ghost.setFlipX(flipX).setAlpha(alpha).setVisible(true);
    ghost.setPosition(image.x, y).setScale(image.scaleX).setDepth(image.depth + 0.0005);
    cropToPlace(ghost, this.motion.screen, this.edge);
  }
}
