import type Phaser from 'phaser';
import { BEDS } from '../sim/furniture';
import type { Resident } from '../sim/types';
import { lieSeat, lieSwing, WALK_CYCLE, type Clip } from './characters';

/** Arredonda as curvas do caminho. Quanto maior, mais macio e mais atrasado. */
const SMOOTHING = 70;

/** Onde senta: um pouco para dentro da beirada do colchão. */
const SEAT_DEPTH = BEDS.front + 7;

const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;

/**
 * Lugar e tamanho na tela. `from` e `to`: trecho em que aparece, quando uma parede esconde
 * o resto. Só o modo de imagens precisa disso.
 */
export interface Place { x: number; y: number; scale: number; from?: number; to?: number }

export type Project = (
  x: number, floor: number, depth: number, height: number,
) => Place;

/**
 * Onde o Red está e o que faz neste quadro, entre um passo e outro da simulação.
 * Vale para os dois desenhos: o 3D (Actor) e o de imagens (ResidentSprite).
 */
export class ResidentMotion {
  x = 0;
  floor = 0;
  depth = 0;
  /** Altura acima do piso: a da cama, para quem está nela. */
  height = 0;
  clip: Clip = 'walk';
  /** Ponto da animação: 1 = um ciclo completo. */
  cycle = 0;
  /** Lugar e tamanho na tela, já com a perspectiva. */
  screen: Place = { x: 0, y: 0, scale: 1 };
  visible = false;
  private smooth: { x: number; depth: number } | null = null;

  constructor(readonly resident: Resident) {}

  update(
    progress: number, delta: number, now: number, area: Phaser.Geom.Rectangle, project: Project,
  ): void {
    const { resident } = this;
    const inBed = lerp(resident.previousInBed, resident.inBed, progress);
    this.floor = lerp(resident.previousFloor, resident.floor, progress);
    this.follow(
      lerp(resident.previousX, resident.x, progress),
      lerp(resident.previousDepth, resident.depth, progress), delta,
    );
    const seat = lieSeat(inBed);
    this.depth = lerp(lerp(this.depth, SEAT_DEPTH, seat), BEDS.depth, lieSwing(inBed));
    this.height = BEDS.height * seat;
    this.screen = project(this.x, this.floor, this.depth, this.height);
    const { x, y } = this.screen;
    this.visible = x > area.left - 60 && x < area.right + 60 && y > area.top && y < area.bottom + 120;
    if (this.visible) this.pose(progress, inBed, now);
    // Quando voltar à tela, já aparece no lugar certo.
    else this.smooth = null;
  }

  /** Segue a simulação com um leve atraso, que arredonda os cantos do caminho. */
  private follow(x: number, depth: number, delta: number): void {
    const smooth = this.smooth ??= { x, depth };
    const ease = 1 - Math.exp(-delta / SMOOTHING);
    smooth.x += (x - smooth.x) * ease;
    smooth.depth += (depth - smooth.depth) * ease;
    this.x = smooth.x;
    this.depth = smooth.depth;
  }

  private pose(progress: number, inBed: number, now: number): void {
    const { resident } = this;
    const play = (clip: Clip, cycle: number) => {
      this.clip = clip;
      this.cycle = cycle;
    };
    // O id desencontra os relógios, para não ficarem todos em sincronia.
    const seconds = now / 1000 + resident.id * 0.37;
    if (resident.state === 'doing') {
      if (resident.activity === 'eat') return play('eat', seconds / 1.6);
      if (resident.activity === 'sleep') return play('sleep', seconds / 2.8);
      return play('dance', seconds / 0.9);
    }
    if (inBed > 0) return play('lie', inBed);
    if (resident.floor !== resident.previousFloor) return play('ride', seconds / 2.4);

    // Andar segue a DISTÂNCIA, e não o relógio: assim o pé não patina.
    const walked = lerp(resident.previousWalked, resident.walked, progress);
    const cycle = resident.id * 0.37 + walked / WALK_CYCLE;
    const inward = resident.depth - resident.previousDepth;
    // De costas ou de frente quando anda mais em profundidade do que de lado.
    if (Math.abs(inward) > Math.abs(resident.x - resident.previousX) * 1.3) {
      return play(inward > 0 ? 'away' : 'toward', cycle);
    }
    return play('walk', cycle);
  }
}
