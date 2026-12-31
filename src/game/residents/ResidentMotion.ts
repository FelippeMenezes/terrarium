import type Phaser from 'phaser';
import type { Layout } from '../../sim/aquarium/layout.ts';
import { BUNK, TOILET } from '../../sim/furniture/index.ts';
import { lerp } from '../../sim/math.ts';
import { CHANGE } from '../../sim/residents/changing.ts';
import { VISIT } from '../../sim/residents/toiletVisit.ts';
import type { Resident } from '../../sim/types.ts';
import { DRINK_SECONDS, FRIDGE_SECONDS, SERVE_SECONDS, STEP_SECONDS } from '../../sim/world/settings.ts';
import { jumpHeight } from '../mechanisms/closetVisit.ts';
import { PAN_SECONDS } from '../mechanisms/cooking.ts';
import { isDrinking } from '../mechanisms/fountains.ts';
import { fridgeVisit } from '../mechanisms/fridgeDoor.ts';
import { isInToilet, isVisiting } from '../mechanisms/toilets.ts';
import { isTreatingWater, valveTurn } from '../mechanisms/valves.ts';
import { isRunningInWheel, wheelStep } from '../mechanisms/wheels.ts';
import { IDLE_SECONDS, isLying, lieSeat, lieSwing, RUN_CYCLE, RUNG, WALK_CYCLE, type Clip } from './characters.ts';
import { isAsleep } from './snore.ts';

/** Arredonda as curvas do caminho. Quanto maior, mais macio e mais atrasado. */
const SMOOTHING = 70;

/** Ponto da animação `serve` em que a comida já ficou na travessa e as mãos voltaram, vazias. */
const SERVED = 0.7;

/** Onde senta: um pouco para dentro da ponta do colchão. */
const SEAT_DEPTH = BUNK.front + 7;

/**
 * Lugar e tamanho na tela. `from` e `to`: trecho em que aparece, quando uma parede esconde
 * o resto. Só o modo de imagens precisa disso.
 */
export interface Place { x: number; y: number; scale: number; from?: number; to?: number }

export type Project = (x: number, floor: number, depth: number, height: number) => Place;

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
  /** Está sobre o arame de uma roda de hamster, e não no piso. */
  inWheel = false;
  /** Lugar suavizado, que segue o da simulação com um leve atraso. null: fora da tela. */
  private smooth: { x: number; depth: number } | null = null;

  constructor(readonly resident: Resident, private readonly layout: Layout) {}

  update(progress: number, delta: number, now: number, area: Phaser.Geom.Rectangle, project: Project): void {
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
    if (resident.changing && resident.state === 'doing') this.height += jumpHeight(this.elapsed(progress));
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

  /** Há quantos segundos faz o que faz, sem os degraus de 0,1 s da simulação. */
  private elapsed(progress: number): number {
    const { elapsed } = this.resident;
    return Math.max(0, lerp(elapsed - STEP_SECONDS, elapsed, progress));
  }

  /** Quantos segundos faltam, também sem degraus. */
  private remaining(progress: number): number {
    const { remaining } = this.resident;
    return lerp(remaining + STEP_SECONDS, remaining, progress);
  }

  /** Distância já andada, que move as pernas. */
  private walked(progress: number): number {
    return lerp(this.resident.previousWalked, this.resident.walked, progress);
  }

  /** O id desencontra os Reds, para não ficarem todos em sincronia. */
  private get offset(): number {
    return this.resident.id * 0.37;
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

  /** Escolhe a animação e o ponto dela. `inBed` e `climbed`: já suavizados. */
  private pose(progress: number, inBed: number, climbed: number, now: number): void {
    const { resident } = this;
    // Na fila do armário: a mesma pose de quem espera no elevador.
    if (resident.state === 'waiting') return this.stand(now);
    if (resident.state === 'doing') return this.act(progress, now);

    if (inBed > 0) return this.play(resident.onSide ? 'lieSide' : 'lie', inBed);
    const seated = lerp(resident.previousSeated, resident.seated, progress);
    if (seated > 0) return this.play(resident.stool === 'stoolBack' ? 'sit' : 'sitAway', seated);
    if (climbed > 0) return this.play('climb', (climbed * BUNK.rise) / (RUNG * 2));
    if (resident.floor !== resident.previousFloor) return this.stand(now);
    this.travel(progress);
  }

  /** Troca a animação, e anota quando ele adormece. */
  private play(clip: Clip, cycle: number): void {
    if (!isAsleep(clip)) this.asleepSince = -Infinity;
    else if (isLying(this.clip)) this.asleepSince = cycle;
    this.clip = clip;
    this.cycle = cycle;
  }

  /** Parado, em pé. O ciclo é longo: o 0,618 (razão áurea) espalha os vizinhos por ele inteiro. */
  private stand(now: number): void {
    this.play('ride', now / 1000 / IDLE_SECONDS + this.resident.id * 0.618);
  }

  /** Já está no lugar da atividade. */
  private act(progress: number, now: number): void {
    const { resident } = this;
    const { spot, activity } = resident;
    if (resident.changing) return this.play('change', this.elapsed(progress) / CHANGE.seconds);
    if (activity === 'idle') return this.stand(now);
    if (isRunningInWheel(resident)) return this.play('run', this.offset + this.walked(progress) / RUN_CYCLE);
    /** Para o que se repete sem começo nem fim marcados. */
    const seconds = now / 1000 + this.offset;
    if (isTreatingWater(resident)) {
      return spot === 'valve' ? this.play('valve', valveTurn(resident.id, now).cycle) : this.play('inspect', seconds / 7);
    }
    if (isDrinking(resident)) return this.play('drink', this.elapsed(progress) / DRINK_SECONDS);
    if (isVisiting(resident)) return this.visitToilet(progress, now);
    if (spot === 'fridge') return this.play('fetch', fridgeVisit({ remaining: this.remaining(progress) }, FRIDGE_SECONDS));
    if (spot === 'stove') {
      // Ao chegar, segura o cabo e põe a comida; no fim, tira e solta: o mesmo movimento, de trás para a frente
      const place = Math.min(this.elapsed(progress), this.remaining(progress)) / PAN_SECONDS;
      return place < 1 ? this.play('pan', Math.max(0, place)) : this.play('cook', seconds / 3.4);
    }
    if (spot === 'buffet') {
      const done = this.elapsed(progress) / SERVE_SECONDS;
      // Quem veio comer faz o contrário, a partir do ponto em que as mãos ainda estão vazias: debruça, pega e se endireita
      return this.play('serve', activity === 'eat' ? Math.max(0, SERVED * (1 - done)) : done);
    }
    if (resident.stool) return this.play(resident.stool === 'stoolBack' ? 'eat' : 'eatAway', this.elapsed(progress) / 2.6);
    // Na cozinha, à espera da geladeira ou do buffet
    if (activity === 'cook' || activity === 'eat') return this.stand(now);
    if (activity === 'sleep') return this.play(resident.onSide ? 'sleepSide' : 'sleep', seconds / 2.8);
    this.play('dance', seconds / 0.9);
  }

  /** Corre a porta, entra, senta-se, toma banho e sai, no relógio da simulação (VISIT). */
  private visitToilet(progress: number, now: number): void {
    const seconds = this.elapsed(progress);
    const within = ({ from, to }: { from: number; to: number }) => (seconds - from) / (to - from);
    if (seconds < VISIT.enter.from) return this.play('slide', seconds / VISIT.enter.from);
    if (seconds < VISIT.enter.to || seconds > VISIT.leave.from) {
      return this.play(seconds < VISIT.enter.to ? 'away' : 'toward', this.offset + this.walked(progress) / WALK_CYCLE);
    }
    if (seconds > VISIT.bathe.from && seconds < VISIT.bathe.to) return this.play('bathe', (seconds - VISIT.bathe.from) / 5.2);
    if (seconds < VISIT.sit.from || seconds > VISIT.rise.to) return this.stand(now);
    if (seconds < VISIT.sit.to) return this.play('squat', within(VISIT.sit));
    if (seconds > VISIT.rise.from) return this.play('squat', 1 - within(VISIT.rise));
    this.play('seated', (seconds - VISIT.sit.to) / 2.8);
  }

  /** Andar e correr seguem a DISTÂNCIA, e não o relógio: assim o pé não patina. */
  private travel(progress: number): void {
    const { resident } = this;
    const { meal } = resident;
    const running = resident.running && !meal;
    const cycle = this.offset + this.walked(progress) / (running ? RUN_CYCLE : WALK_CYCLE);
    const inward = resident.depth - resident.previousDepth;
    // De costas ou de frente quando anda mais em profundidade do que de lado.
    if (Math.abs(inward) > Math.abs(resident.x - resident.previousX) * 1.3) {
      if (meal) return this.play(inward > 0 ? 'carryAway' : 'carryToward', cycle);
      if (running) return this.play(inward > 0 ? 'runAway' : 'runToward', cycle);
      return this.play(inward > 0 ? 'away' : 'toward', cycle);
    }
    if (meal) return this.play('carry', cycle);
    this.play(running ? 'run' : 'walk', cycle);
  }
}
