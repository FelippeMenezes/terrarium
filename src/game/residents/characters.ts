// Animações dos Reds e formato das folhas de imagens do modo sem placa de vídeo, fotografadas por
// photoStudio.ts.

import { CM, RED_HEIGHT_CM } from '../../sim/aquarium/map.ts';
import { BUNK } from '../../sim/furniture/index.ts';
import { smooth } from '../../sim/math.ts';
import { CHANGE } from '../../sim/residents/changing.ts';

/** Tamanho de um quadro em unidades do Red. O chão fica em GROUND, contando do topo. */
export const FRAME_WIDTH = 64;
/** Altura de cada foto. */
export const FRAME_HEIGHT = 78;
/** Altura do chão dentro da foto, de cima para baixo. */
export const GROUND = 74;
/** Fotos por fileira na folha. */
export const SHEET_COLUMNS = 6;
/** As fotos são tiradas levemente de cima. Em radianos. */
export const TILT = 0.13;

export type Clip =
  | 'walk'
  | 'ride'
  | 'eat'
  | 'dance'
  | 'sleep'
  | 'away'
  | 'toward'
  | 'lie'
  | 'climb'
  | 'lieSide'
  | 'sleepSide'
  | 'run'
  | 'runAway'
  | 'runToward'
  | 'dangle'
  | 'inspect'
  | 'valve'
  | 'carry'
  | 'carryAway'
  | 'carryToward'
  | 'fetch'
  | 'cook'
  | 'pan'
  | 'serve'
  | 'change'
  | 'eatAway'
  | 'sit'
  | 'sitAway'
  | 'drink'
  | 'slide'
  | 'squat'
  | 'seated'
  | 'bathe';
const LENGTHS: Record<Clip, number> = {
  walk: 14,
  /** Parado. Os instantes de cada foto estão em RIDE_TIMES. */
  ride: 10,
  /** Sentado à mesa, de frente para o vidro, comendo com as mãos. */
  eat: 8,
  dance: 14,
  sleep: 6,
  /** Andando para o fundo da sala, de costas. */
  away: 10,
  /** Voltando para a frente. */
  toward: 10,
  /** De em pé, junto à cama, até deitado. De trás para frente, é o levantar. */
  lie: 18,
  /** Subindo a escada do beliche, de costas. De trás para frente, é a descida. */
  climb: 10,
  /** Deitar de ladinho. O começo é igual a `lie`: ver lieFrame. */
  lieSide: 8,
  sleepSide: 6,
  /** Correndo de lado, para o fundo e para a frente. */
  run: 10,
  runAway: 6,
  runToward: 6,
  /** Pendurado pelo cursor. Uma foto só: o balanço é a imagem inteira que gira. */
  dangle: 1,
  /** Anotando na prancheta, diante do filtro. */
  inspect: 6,
  /** Uma puxada no volante do registro. De trás para frente, é o fechar. */
  valve: 8,
  /** Andando com a comida nas mãos: de lado, para o fundo e para a frente. */
  carry: 8,
  carryAway: 4,
  carryToward: 4,
  /** Abrindo a geladeira e pegando algo. */
  fetch: 5,
  /** Mexendo a comida na chapa. */
  cook: 6,
  /** Segurando o cabo da frigideira e pondo a comida nela. De trás para a frente, tira a comida e solta o cabo. */
  pan: 6,
  /** Pondo a comida pronta no buffet. */
  serve: 6,
  /** Abrindo o armário e trocando de roupa em um salto giratório. Os instantes estão em CHANGE_TIMES. */
  change: 20,
  /** O mesmo `eat`, na cadeira de costas para o vidro. */
  eatAway: 8,
  /** Sentando-se à mesa, de frente e de costas para o vidro. De trás para a frente, levanta. */
  sit: 5,
  sitAway: 5,
  /** Curvando-se sobre o bebedouro, bebendo do jato e secando a boca. Os instantes estão em DRINK_TIMES. */
  drink: 10,
  /** Correndo a porta do banheiro, de costas para o vidro. */
  slide: 4,
  /** Sentando-se no banheiro, e já sentado. Só se vê a sombra: ver SHADOW_CLIPS. */
  squat: 5,
  seated: 4,
  /** Tomando banho: esfrega o cabelo e depois um braço. */
  bathe: 10,
};

/** Primeiro quadro e quantidade de quadros de cada animação, em sequência na folha. */
export const CLIPS = {} as Record<Clip, { start: number; length: number }>;
let next = 0;
for (const clip of Object.keys(LENGTHS) as Clip[]) {
  CLIPS[clip] = { start: next, length: LENGTHS[clip] };
  next += LENGTHS[clip];
}
/** Quantas fotos cabem na folha de um Red. */
export const FRAME_COUNT = next;

/** Só aparecem como sombra, com a porta do banheiro fechada: a foto colorida delas não ocupa memória. */
const SHADOW_CLIPS: Clip[] = ['squat', 'seated', 'bathe'];
/** Esta foto só serve para a sombra? */
export const isShadowOnly = (frame: number) =>
  SHADOW_CLIPS.some((clip) => frame >= CLIPS[clip].start && frame < CLIPS[clip].start + CLIPS[clip].length);

/** Segundos de um ciclo de quem está parado: longo, para o jeito de ficar em pé não parecer relógio. */
export const IDLE_SECONDS = 9.6;
/**
 * Instantes das fotos de `ride`. São 10 fotos para quase 10 segundos: juntas onde o corpo se mexe
 * (troca a perna de apoio, vira a cabeça) e raras onde ele fica quieto.
 */
const RIDE_TIMES = [0, 0.13, 0.19, 0.32, 0.45, 0.51, 0.6, 0.66, 0.84, 0.95];
/** Os de `change`, em segundos: a mesma ideia, com mais fotos no ar, uma a cada oitavo do salto. */
const CHANGE_TIMES = [
  0, 0.3, 0.55, 0.7, 0.85, 1, 1.25, 1.65,
  ...Array.from({ length: 8 }, (_, i) => CHANGE.jump.from + ((i + 0.01) / 8) * (CHANGE.jump.to - CHANGE.jump.from)),
  CHANGE.jump.to, 2.8, 3, 3.4,
].map((seconds) => seconds / CHANGE.seconds);
/** Os de `drink`: mais fotos ao se curvar e ao se endireitar. */
const DRINK_TIMES = [0, 0.05, 0.1, 0.16, 0.34, 0.5, 0.66, 0.79, 0.85, 0.91];
/** Trecho de `drink` em que o botão está apertado e há água no bebedouro. */
export const DRINK_JET = { from: 0.12, to: 0.78 };
/** Animações de fotos em instantes desiguais. */
const TIMES: Partial<Record<Clip, number[]>> = { ride: RIDE_TIMES, change: CHANGE_TIMES, drink: DRINK_TIMES };

/** Têm começo e fim, em vez de se repetir. */
const ENDING: ReadonlySet<Clip> = new Set<Clip>(['fetch', 'pan', 'serve', 'change', 'sit', 'sitAway', 'drink', 'slide', 'squat']);
/** Esta animação tem começo e fim? */
export const hasEnd = (clip: Clip): boolean => ENDING.has(clip);

/** Quadro de uma animação que se repete, a partir do seu começo na folha. */
export function frameAt(clip: Clip, cycle: number): number {
  const t = hasEnd(clip) ? cycle : ((cycle % 1) + 1) % 1;
  const times = TIMES[clip];
  if (times) {
    let index = 0;
    while (index + 1 < times.length && times[index + 1]! <= t) index++;
    return index;
  }
  if (hasEnd(clip)) return Math.min(CLIPS[clip].length - 1, Math.floor(cycle * CLIPS[clip].length));
  return Math.floor(t * CLIPS[clip].length);
}
/** Ponto do ciclo em que esse quadro é fotografado. */
export const frameTime = (clip: Clip, index: number): number => TIMES[clip]?.[index] ?? index / CLIPS[clip].length;

// Deitar, de 0 (em pé, junto à cama) a 1 (deitado). A pose (poses/) e o caminho
// (ResidentMotion.ts) usam estas mesmas curvas, para mãos e corpo andarem juntos.

/** Sobe, com as mãos no colchão, até sentar na beirada. */
export const lieSeat = (t: number) => smooth(t, 0.2, 0.42);
/** Puxa as pernas e escorrega para dentro da cama. */
export const lieSwing = (t: number) => smooth(t, 0.56, 0.76);
/** Tomba de costas, até o travesseiro. */
export const lieFall = (t: number) => smooth(t, 0.66, 1);
/**
 * Quanto as fotos de `lie` são tiradas mais para cima: sentado, os pés balançam abaixo do chão
 * do quadro e sairiam cortados. Quem desenha a foto desconta o mesmo tanto.
 */
export const lieLift = (t: number) => 12 * (lieSeat(t) - lieSwing(t));

/** Vira de lado e encolhe as pernas. Só depois de as pernas já estarem na cama. */
export const lieRoll = (t: number) => smooth(t, 0.7, 1);
/** Antes deste quadro de `lie`, deitar de costas e de ladinho são iguais. */
export const SIDE_FROM = CLIPS.lie.length - LENGTHS.lieSide;
/** Está se deitando ou se levantando? */
export const isLying = (clip: Clip) => clip === 'lie' || clip === 'lieSide';

/** Quadro da folha para o ponto `t` de deitar. As fotos do começo servem às duas maneiras. */
export function lieFrame(clip: Clip, t: number): { frame: number; time: number } {
  const last = CLIPS.lie.length - 1;
  const index = Math.round(t * last);
  const side = clip === 'lieSide' && index >= SIDE_FROM;
  return { frame: side ? CLIPS.lieSide.start + index - SIDE_FROM : CLIPS.lie.start + index, time: index / last };
}

/** Distância entre os degraus da escada do beliche. Em um ciclo de `climb`, sobem-se dois. */
export const RUNG = BUNK.rise / BUNK.rungs;

/** Do meio do corpo até onde o pé toca o chão. */
export const STEP_REACH = 10.5;
/** Parte do ciclo em que o pé fica no chão. */
export const STANCE = 0.6;

/** Altura média dos seis corpos, em unidades do Red. */
const MODEL_HEIGHT = 61;
/** Quantas vezes o Red é ampliado dentro do aquário, para medir RED_HEIGHT_CM. */
export const CHARACTER_SCALE = (RED_HEIGHT_CM * CM) / MODEL_HEIGHT;
/** Distância percorrida em um ciclo de caminhada. Com ela o pé não "patina". */
export const WALK_CYCLE = ((STEP_REACH * 2) / STANCE) * CHARACTER_SCALE;

/** Corrida: o pé pisa quase embaixo do corpo e empurra bem atrás dele. */
export const RUN_REACH = { front: 6, back: 18 };
/** Menos da metade do ciclo: entre um pé e outro, o corpo fica no ar. */
export const RUN_STANCE = 0.35;
/** Distância percorrida em um ciclo de corrida, como WALK_CYCLE. */
export const RUN_CYCLE = ((RUN_REACH.front + RUN_REACH.back) / RUN_STANCE) * CHARACTER_SCALE;

/** Quanto o volante do registro gira em cada puxada, em radianos. */
export const VALVE_SWEEP = 0.8;
/** Em uma puxada (0 a 1), quanto do giro já foi feito. Depois as mãos soltam e voltam para cima, com ele parado. */
export const VALVE_RELEASE = 0.6;
/** Quanto do puxão no volante já foi dado, de 0 a 1. */
export const valvePull = (t: number) => smooth(t, 0.04, VALVE_RELEASE);

/** Animações em que o Red vira o corpo para onde vai. */
export const isTravelling = (clip: Clip) => (
  clip === 'walk' || clip === 'away' || clip === 'toward' || clip === 'run' || clip === 'runAway' || clip === 'runToward'
  || clip === 'carry' || clip === 'carryAway' || clip === 'carryToward'
);
/** O ponto da foto que fica no lugar do Red: os pés. */
export const ORIGIN_Y = GROUND / FRAME_HEIGHT;

/**
 * O vermelho do jogo: portas das salas e contorno do selecionado. Nas fotos das salas, a porta é
 * pintada por `DOOR`, em tools/bake/rooms.glsl.
 */
export const RED_COLOR = '#ff2a2a';
/** Contorno do Red selecionado, nos dois modos de desenho. */
export const SELECTION_COLOR = RED_COLOR;
/** Opacidade da imagem que o cursor carrega: sobre uma sala aberta, e onde não se pode soltar. */
export const CARRIED_ALPHA = { welcome: 0.88, refused: 0.4 };
