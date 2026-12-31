import type Phaser from 'phaser';
import type { Layout } from '../sim/layout';
import { CHANGE } from '../sim/changing';
import type { Resident } from '../sim/types';
import { DRINK_SECONDS, FRIDGE_SECONDS, SERVE_SECONDS, STEP_SECONDS } from '../sim/World';
import { IDLE_SECONDS, isLying, lieSeat, lieSwing, RUN_CYCLE, RUNG, WALK_CYCLE, type Clip } from './characters';
import { jumpHeight } from './closetVisit';
import { isDrinking } from './Fountain';
import { fridgeVisit, PAN_SECONDS } from './Kitchen';
import { isAsleep } from './snore';
import { isInToilet, isVisiting } from './Toilet';
import { VISIT } from '../sim/toiletVisit';
import { BUNK, TOILET } from '../sim/furniture';
import { isTreatingWater, valveTurn } from './Valves';
import { isRunningInWheel, wheelStep } from './Wheels';

/** Arredonda as curvas do caminho. Quanto maior, mais macio e mais atrasado. */
const SMOOTHING = 70;

/** Ponto da animação `serve` em que a comida já ficou na travessa e as mãos voltaram, vazias. */
const SERVED = 0.7;

/** Onde senta: um pouco para dentro da ponta do colchão. */
const SEAT_DEPTH = BUNK.front + 7;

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
  /** Ponto do relógio do sono (`cycle`) em que adormeceu. -Infinity: já dormia ao aparecer na tela. */
  asleepSince = -Infinity;
  private smooth: { x: number; depth: number } | null = null;

  /** Está sobre o arame de uma roda de hamster, e não no piso. */
  inWheel = false;

  constructor(readonly resident: Resident, private readonly layout: Layout) {}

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
    const climbed = lerp(resident.previousClimbed, resident.climbed, progress);
    this.depth = lerp(lerp(this.depth, SEAT_DEPTH, seat), BUNK.hip, lieSwing(inBed));
    // Em cima, sai da frente da escada e vai para o meio da cama.
    if (climbed > 0) this.x += -resident.bedSide * BUNK.ladder * lieSwing(inBed);
    this.height = BUNK.rise * climbed + BUNK.height * seat;
    // Na sala das rodas, só se passa da frente delas entrando em uma.
    const step = this.layout.roomAt(this.x, Math.round(this.floor))?.activity === 'generate' ? wheelStep(this.depth) : 0;
    this.inWheel = step > 0;
    this.height += step;
    if (resident.changing && resident.state === 'doing') this.height += jumpHeight(this.changing(progress));
    this.screen = project(this.x, this.floor, this.depth, this.height);
    if (isInToilet(resident, this.depth)) {
      // Os braços abertos não atravessam a garrafa
      const edge = (side: number) => project(resident.targetX + side * (TOILET.radius - 1), this.floor, TOILET.depth, 0).x;
      this.screen = { ...this.screen, from: edge(-1), to: edge(1) };
    }
    const { x, y } = this.screen;
    this.visible = x > area.left - 60 && x < area.right + 60 && y > area.top && y < area.bottom + 120;
    if (this.visible) this.pose(progress, inBed, climbed, now);
    // Quando voltar à tela, já aparece no lugar certo.
    else this.smooth = null;
  }

  /** Há quantos segundos está trocando de roupa. */
  private changing(progress: number): number {
    const { elapsed } = this.resident;
    return Math.max(0, lerp(elapsed - STEP_SECONDS, elapsed, progress));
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

  /** Corre a porta, entra, senta-se, toma banho e sai, no relógio da simulação (VISIT). */
  private visitToilet(progress: number, play: (clip: Clip, cycle: number) => void, idle: number): void {
    const { resident } = this;
    const seconds = Math.max(0, lerp(resident.elapsed - STEP_SECONDS, resident.elapsed, progress));
    const within = ({ from, to }: { from: number; to: number }) => (seconds - from) / (to - from);
    if (seconds < VISIT.enter.from) return play('slide', seconds / VISIT.enter.from);
    if (seconds < VISIT.enter.to || seconds > VISIT.leave.from) {
      const cycle = resident.id * 0.37 + lerp(resident.previousWalked, resident.walked, progress) / WALK_CYCLE;
      return play(seconds < VISIT.enter.to ? 'away' : 'toward', cycle);
    }
    if (seconds > VISIT.bathe.from && seconds < VISIT.bathe.to) return play('bathe', (seconds - VISIT.bathe.from) / 5.2);
    if (seconds < VISIT.sit.from || seconds > VISIT.rise.to) return play('ride', idle);
    if (seconds < VISIT.sit.to) return play('squat', within(VISIT.sit));
    if (seconds > VISIT.rise.from) return play('squat', 1 - within(VISIT.rise));
    return play('seated', (seconds - VISIT.sit.to) / 2.8);
  }

  private pose(progress: number, inBed: number, climbed: number, now: number): void {
    const { resident } = this;
    const play = (clip: Clip, cycle: number) => {
      if (!isAsleep(clip)) this.asleepSince = -Infinity;
      else if (isLying(this.clip)) this.asleepSince = cycle;
      this.clip = clip;
      this.cycle = cycle;
    };
    // O id desencontra os relógios, para não ficarem todos em sincronia.
    const seconds = now / 1000 + resident.id * 0.37;
    // Parado, o ciclo é longo: o 0,618 (razão áurea) espalha os vizinhos por ele inteiro.
    const idle = now / 1000 / IDLE_SECONDS + resident.id * 0.618;
    // Na fila do armário: a mesma pose de quem espera no elevador.
    if (resident.state === 'waiting') return play('ride', idle);
    if (resident.state === 'doing') {
      if (resident.changing) return play('change', this.changing(progress) / CHANGE.seconds);
      // À toa em uma sala vazia: parado, em pé
      if (resident.activity === 'idle') return play('ride', idle);
      if (isRunningInWheel(resident)) {
        return play('run', resident.id * 0.37 + lerp(resident.previousWalked, resident.walked, progress) / RUN_CYCLE);
      }
      if (isTreatingWater(resident)) {
        return resident.spot === 'valve' ? play('valve', valveTurn(resident.id, now).cycle) : play('inspect', seconds / 7);
      }
      if (isDrinking(resident)) return play('drink', Math.max(0, lerp(resident.elapsed - STEP_SECONDS, resident.elapsed, progress)) / DRINK_SECONDS);
      if (isVisiting(resident)) return this.visitToilet(progress, play, idle);
      if (resident.spot === 'fridge') {
        return play('fetch', fridgeVisit({ remaining: lerp(resident.remaining + STEP_SECONDS, resident.remaining, progress) }, FRIDGE_SECONDS));
      }
      if (resident.spot === 'stove') {
        // Ao chegar, segura o cabo e põe a comida; no fim, tira e solta: o mesmo movimento, de trás para a frente
        const since = lerp(resident.elapsed - STEP_SECONDS, resident.elapsed, progress);
        const left = lerp(resident.remaining + STEP_SECONDS, resident.remaining, progress);
        const place = Math.min(since, left) / PAN_SECONDS;
        return place < 1 ? play('pan', Math.max(0, place)) : play('cook', seconds / 3.4);
      }
      if (resident.spot === 'buffet') {
        const done = Math.max(0, lerp(resident.elapsed - STEP_SECONDS, resident.elapsed, progress)) / SERVE_SECONDS;
        // Quem veio comer faz o contrário, a partir do ponto em que as mãos ainda estão vazias: debruça, pega e se endireita
        return play('serve', resident.activity === 'eat' ? Math.max(0, SERVED * (1 - done)) : done);
      }
      if (resident.stool) {
        return play(resident.stool === 'stoolBack' ? 'eat' : 'eatAway', Math.max(0, lerp(resident.elapsed - STEP_SECONDS, resident.elapsed, progress)) / 2.6);
      }
      // Na cozinha, à espera da geladeira ou do buffet
      if (resident.activity === 'cook' || resident.activity === 'eat') return play('ride', idle);
      if (resident.activity === 'sleep') return play(resident.onSide ? 'sleepSide' : 'sleep', seconds / 2.8);
      return play('dance', seconds / 0.9);
    }
    if (inBed > 0) return play(resident.onSide ? 'lieSide' : 'lie', inBed);
    const seated = lerp(resident.previousSeated, resident.seated, progress);
    if (seated > 0) return play(resident.stool === 'stoolBack' ? 'sit' : 'sitAway', seated);
    if (climbed > 0) return play('climb', (climbed * BUNK.rise) / (RUNG * 2));
    if (resident.floor !== resident.previousFloor) return play('ride', idle);

    // Andar e correr seguem a DISTÂNCIA, e não o relógio: assim o pé não patina.
    const walked = lerp(resident.previousWalked, resident.walked, progress);
    const cycle = resident.id * 0.37 + walked / (resident.running && !resident.meal ? RUN_CYCLE : WALK_CYCLE);
    const inward = resident.depth - resident.previousDepth;
    // De costas ou de frente quando anda mais em profundidade do que de lado.
    const { meal } = resident;
    if (Math.abs(inward) > Math.abs(resident.x - resident.previousX) * 1.3) {
      if (meal) return play(inward > 0 ? 'carryAway' : 'carryToward', cycle);
      if (resident.running) return play(inward > 0 ? 'runAway' : 'runToward', cycle);
      return play(inward > 0 ? 'away' : 'toward', cycle);
    }
    if (meal) return play('carry', cycle);
    return play(resident.running ? 'run' : 'walk', cycle);
  }
}
