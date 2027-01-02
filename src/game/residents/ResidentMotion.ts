import type Phaser from 'phaser';
import type { Layout } from '../../sim/aquarium/layout.ts';
import { type CardioTask, type SpotKind, TOILET } from '../../sim/furniture/index.ts';
import { approach, lerp, smooth } from '../../sim/math.ts';
import { type Mood, moodOf } from '../../sim/residents/mood.ts';
import { bunkHeight, climbed, ROMANCE } from '../../sim/residents/romance.ts';
import { VISIT } from '../../sim/residents/toiletVisit.ts';
import type { Resident } from '../../sim/types.ts';
import { isOutside } from '../../sim/world/arrivals.ts';
import { isRunning } from '../../sim/world/pace.ts';
import { BROWSE_SECONDS, DRINK_SECONDS, FRIDGE_SECONDS, PAN_SECONDS, PONDER_SECONDS, QUANTUM_SECONDS, ROUND_SECONDS, SEARCH_SECONDS, SERVE_SECONDS, SHIFT_SECONDS, STEP_SECONDS } from '../../sim/world/settings.ts';
import { SNIPS } from '../mechanisms/atelierMachines.ts';
import { crankAt, driftAt, isOnTreadmill, machineOf, MOUNT, PERCH } from '../mechanisms/cardioMachines.ts';
import { strideAt, throwWay, WAVES } from '../mechanisms/circuitMachines.ts';
import { isDrinking } from '../mechanisms/fountains.ts';
import { fridgeVisit } from '../mechanisms/fridgeDoor.ts';
import { ZAP } from '../mechanisms/growthRay.ts';
import { searchVisit } from '../mechanisms/storageDoors.ts';
import { isInToilet, isVisiting } from '../mechanisms/toilets.ts';
import { isTreatingWater, valveTurn } from '../mechanisms/valves.ts';
import { isRunningInWheel, wheelStep } from '../mechanisms/wheels.ts';
import { IDLE_SECONDS, moodShown, RUN_CYCLE, WALK_CYCLE, type Clip } from './characters.ts';

/** Segundos de um ciclo de tremor do choque. */
const SHOCK_SECONDS = 0.45;

/** O que se vê em cada posto da fábrica, do ateliê, da academia e da sala de circuito, e quantas vezes o gesto se repete em um turno. */
const SHIFT_CLIPS: Partial<Record<SpotKind, { clip: Clip; cycles: number }>> = {
  bench: { clip: 'assemble', cycles: 2 },
  panel: { clip: 'tune', cycles: 1 },
  belt: { clip: 'pack', cycles: 2 },
  spar: { clip: 'spar', cycles: 1 },
  print: { clip: 'inspect', cycles: 1 },
  fly: { clip: 'fly', cycles: 1 },
  // O mesmo número de tesouradas que move a tesoura (moveAtelier)
  cut: { clip: 'cut', cycles: SNIPS },
  sew: { clip: 'sew', cycles: 1 },
  forge: { clip: 'forge', cycles: 2 },
  wire: { clip: 'wire', cycles: 1 },
  design: { clip: 'design', cycles: 1 },
  fit: { clip: 'fit', cycles: 1 },
  // O mesmo relógio que move a barra e os pesos (moveGym)
  lift: { clip: 'lift', cycles: 1 },
  pull: { clip: 'pull', cycles: 1 },
  // O mesmo que move a corda e o pneu (moveCircuit). O pneu não se repete: quem acaba antes espera a troca
  ropes: { clip: 'ropes', cycles: WAVES },
  flip: { clip: 'flip', cycles: 1 },
};

/** Arredonda as curvas do caminho. Quanto maior, mais macio e mais atrasado. */
const SMOOTHING = 70;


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
  /** Altura acima do piso: a do degrau das rodas de hamster, a do colchão ou a dos aparelhos de cardio. */
  height = 0;
  /** Quanto dessa altura não tem nada embaixo: a sombra fica no piso. */
  aloft = 0;
  clip: Clip = 'walk';
  /** Ponto da animação: 1 = um ciclo completo. */
  cycle = 0;
  /** Lugar e tamanho na tela, já com a perspectiva. */
  screen: Place = { x: 0, y: 0, scale: 1 };
  visible = false;
  /** O jeito dele agora: muda a animação e o rosto. */
  mood: Mood = 'healthy';
  /** Lugar suavizado, que segue o da simulação com um leve atraso. null: fora da tela. */
  private place: { x: number; depth: number } | null = null;

  /** O aparelho de cardio em que está, ou de que desce, e quanto já subiu nele, de 0 a 1. */
  private machine: CardioTask = 'treadmill';
  private mounted = 0;

  constructor(readonly resident: Resident, private readonly layout: Layout) {}

  update(progress: number, delta: number, now: number, area: Phaser.Geom.Rectangle, project: Project): void {
    const { resident } = this;
    this.floor = lerp(resident.previousFloor, resident.floor, progress);
    const fresh = this.place === null;
    this.follow(
      lerp(resident.previousX, resident.x, progress),
      lerp(resident.previousDepth, resident.depth, progress), delta,
    );
    // Na sala das rodas, só se passa da frente delas entrando em uma.
    this.height = this.layout.roomAt(this.x, Math.round(this.floor))?.activity === 'generate' ? wheelStep(this.depth) : 0;
    if (resident.romance && resident.state === 'doing') this.height = bunkHeight(climbed(this.elapsed(progress)));
    this.mount(progress, delta, fresh);
    // Empurrando o pneu, avança com ele e volta. Para a simulação, não sai do posto
    if (resident.spot === 'flip' && resident.state === 'doing') this.x += throwWay(resident) * strideAt(Math.min(1, this.elapsed(progress) / SHIFT_SECONDS));
    this.screen = project(this.x, this.floor, this.depth, this.height);
    if (isInToilet(resident, this.depth)) {
      // Os braços abertos não atravessam a garrafa
      const edge = (side: number) => project(resident.targetX + side * (TOILET.radius - 1), this.floor, TOILET.depth, 0).x;
      this.screen = { ...this.screen, from: edge(-1), to: edge(1) };
    }
    const { x, y } = this.screen;
    this.visible = !isOutside(resident) && x > area.left - 60 && x < area.right + 60 && y > area.top && y < area.bottom + 120;
    if (this.visible) {
      this.pose(progress, now);
      this.mood = moodShown(resident.look, this.clip, moodOf(resident));
    } else {
      // Quando voltar à tela, já aparece no lugar certo.
      this.place = null;
    }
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
    const place = this.place ??= { x, depth };
    const ease = 1 - Math.exp(-delta / SMOOTHING);
    place.x += (x - place.x) * ease;
    place.depth += (depth - place.depth) * ease;
    this.x = place.x;
    this.depth = place.depth;
  }

  /**
   * Sobe na esteira ou na bicicleta, e desce. Para a simulação, ele está parado na frente do aparelho. `fresh`: acabou de voltar à tela, e já
   * aparece no lugar.
   */
  private mount(progress: number, delta: number, fresh: boolean): void {
    const { resident } = this;
    const machine = machineOf(resident);
    if (machine) this.machine = machine;
    this.mounted = fresh ? Number(!!machine) : approach(this.mounted, Number(!!machine), delta / MOUNT);
    this.aloft = 0;
    if (!this.mounted) return;
    const { depth, height, hop, aloft } = PERCH[this.machine];
    const way = smooth(this.mounted, 0, 1);
    this.depth += depth * way;
    this.height = height * way + hop * Math.sin(way * Math.PI);
    this.aloft = aloft * way;
    if (machine === 'treadmill') this.x += driftAt(this.elapsed(progress), resident);
  }

  /** Escolhe a animação e o ponto dela. */
  private pose(progress: number, now: number): void {
    const { resident } = this;
    if (resident.state === 'doing') return this.act(progress, now);

    const seated = lerp(resident.previousSeated, resident.seated, progress);
    if (seated > 0 && resident.stool === 'desk') return this.play('settle', seated);
    if (seated > 0) return this.play(resident.stool === 'stoolBack' ? 'sit' : 'sitAway', seated);
    if (resident.floor !== resident.previousFloor) return this.stand(now);
    this.travel(progress);
  }

  /** Troca a animação e o ponto dela. */
  private play(clip: Clip, cycle: number): void {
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
    if (activity === 'idle') return this.stand(now);
    if (isRunningInWheel(resident) || isOnTreadmill(resident)) {
      const [clip, length] = resident.look.pregnant ? ['walk', WALK_CYCLE] as const : ['run', RUN_CYCLE] as const;
      return this.play(clip, this.offset + this.walked(progress) / length);
    }
    /** Para o que se repete sem começo nem fim marcados. */
    const seconds = now / 1000 + this.offset;
    if (isTreatingWater(resident)) {
      return spot === 'valve' ? this.play('valve', valveTurn(resident.id, now).cycle) : this.play('inspect', seconds / 7);
    }
    if (isDrinking(resident)) return this.play('drink', this.elapsed(progress) / DRINK_SECONDS);
    if (isVisiting(resident)) return this.visitToilet(progress, now);
    if (spot === 'bedside') return this.date(progress, now);
    if (spot === 'fridge') return this.play('fetch', fridgeVisit({ remaining: this.remaining(progress) }, FRIDGE_SECONDS));
    if (spot === 'stove') {
      // Ao chegar, segura o cabo e põe a comida; no fim, tira e solta: o mesmo movimento, de trás para a frente
      const place = Math.min(this.elapsed(progress), this.remaining(progress)) / PAN_SECONDS;
      return place < 1 ? this.play('pan', Math.max(0, place)) : this.play('cook', seconds / 3.4);
    }
    if (spot === 'buffet') return this.play('serve', this.elapsed(progress) / SERVE_SECONDS);
    if (spot === 'buffetSide') return this.play('take', this.elapsed(progress) / SERVE_SECONDS);
    // O mesmo relógio que abre o móvel: moveStorage
    if (spot === 'drawer' || spot === 'tin' || spot === 'pills') {
      return this.play(spot, searchVisit({ remaining: this.remaining(progress) }, SEARCH_SECONDS));
    }
    if (spot === 'blisters') return this.play('browse', this.elapsed(progress) / BROWSE_SECONDS);
    if (spot === 'watch') return this.play('ponder', this.elapsed(progress) / PONDER_SECONDS);
    if (spot === 'compute') return this.play('compute', this.elapsed(progress) / 10);
    if (spot === 'quantum') return this.play('examine', this.elapsed(progress) / QUANTUM_SECONDS);
    if (spot === 'ray') return this.testRay(this.elapsed(progress));
    const job = spot && SHIFT_CLIPS[spot];
    // Um número inteiro de ciclos em cada turno. Com a sala cheia, ele continua até a hora da troca
    if (job) return this.play(job.clip, (this.elapsed(progress) / SHIFT_SECONDS) * job.cycles);
    if (spot === 'bike') return this.play('pedal', crankAt(this.elapsed(progress), resident));
    // O mesmo relógio que move o alvo (moveRange)
    if (spot === 'rifle' || spot === 'bow') return this.play(spot, this.elapsed(progress) / ROUND_SECONDS);
    if (spot === 'desk') return this.play('write', this.elapsed(progress) / 9);
    if (resident.stool) return this.play(resident.stool === 'stoolBack' ? 'eat' : 'eatAway', this.elapsed(progress) / 2.6);
    // Onde se trabalha em dupla, à espera da vez
    this.stand(now);
  }

  /** Põe os óculos, espera o canhão acender, leva o choque, se recupera e os tira, no relógio do raio (ZAP). */
  private testRay(seconds: number): void {
    const { worn, fire, cease, recovered, end } = ZAP;
    if (seconds < fire) return this.play('goggles', Math.min(1, seconds / worn));
    if (seconds < cease) return this.play('shock', (seconds - fire) / SHOCK_SECONDS);
    if (seconds < recovered) return this.play('recover', (seconds - cease) / (recovered - cease));
    this.play('goggles', Math.max(0, 1 - (seconds - recovered) / (end - recovered)));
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

  /** Conversa, beija, sobe na cama e desce, no relógio do casal (ROMANCE). */
  private date(progress: number, now: number): void {
    const { side = 1 } = this.resident.romance ?? {};
    const seconds = this.elapsed(progress);
    const { chat, kiss } = ROMANCE;
    // Ainda espera o outro chegar
    if (seconds === 0) return this.stand(now);
    // Enquanto um fala, o outro escuta
    if (seconds < chat.to) return this.play('chat', (seconds * 2) / chat.to + (side < 0 ? 0 : 0.5));
    if (seconds < kiss.to) return this.play('kiss', (seconds - kiss.from) / (kiss.to - kiss.from));
    this.play('climb', climbed(seconds));
  }

  /** Andar e correr seguem a DISTÂNCIA, e não o relógio: assim o pé não patina. */
  private travel(progress: number): void {
    const { resident } = this;
    const { meal } = resident;
    const running = isRunning(resident);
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
