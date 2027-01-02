// Animações dos Reds e formato das folhas de imagens do modo sem placa de vídeo, fotografadas por
// photoStudio.ts.

import { CM, RED_HEIGHT_CM } from '../../sim/aquarium/map.ts';
import { smooth } from '../../sim/math.ts';
import type { Mood } from '../../sim/residents/mood.ts';
import type { Look } from '../../sim/types.ts';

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
  | 'away'
  | 'toward'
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
  | 'take'
  | 'eatAway'
  | 'sit'
  | 'sitAway'
  | 'drink'
  | 'slide'
  | 'squat'
  | 'seated'
  | 'bathe'
  | 'chat'
  | 'kiss'
  | 'climb'
  | 'drawer'
  | 'tin'
  | 'pills'
  | 'settle'
  | 'write'
  | 'browse'
  | 'ponder'
  | 'compute'
  | 'examine'
  | 'goggles'
  | 'shock'
  | 'recover'
  | 'assemble'
  | 'tune'
  | 'pack'
  | 'spar'
  | 'fly'
  | 'cut'
  | 'sew'
  | 'forge'
  | 'wire'
  | 'design'
  | 'fit' | 'lift' | 'pull' | 'rifle' | 'bow' | 'pedal' | 'ropes' | 'flip';
const LENGTHS: Record<Clip, number> = {
  walk: 14,
  /** Parado. Os instantes de cada foto estão em RIDE_TIMES. */
  ride: 10,
  /** Sentado à mesa, de frente para o vidro, comendo com as mãos. */
  eat: 8,
  /** Andando para o fundo da sala, de costas. */
  away: 10,
  /** Voltando para a frente. */
  toward: 10,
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
  /** Pegando comida pronta pelo lado do buffet. */
  take: 5,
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
  /** O casal no quarto: conversa, se beija e sobe na cama. De trás para a frente, desce. */
  chat: 8,
  kiss: 5,
  climb: 8,
  /** No depósito: abre a gaveta, a lata ou a tampinha, olha dentro e fecha; senta-se à mesa e escreve. */
  drawer: 8,
  tin: 8,
  pills: 8,
  settle: 4,
  write: 8,
  /** No ambiente clínico: olha as cartelas; depois o relógio e o esqueleto, e pensa. */
  browse: 7,
  ponder: 9,
  /** No laboratório: olha o telão, digita e pensa. */
  compute: 9,
  /** Também nele: analisa o computador quântico; põe os óculos (de trás para a frente, tira), leva o choque do raio e se recupera. */
  examine: 9,
  goggles: 8,
  shock: 4,
  recover: 9,
  /** Na fábrica: enrola a linha no arco, gira o botão do painel, arruma as peças na esteira, dá um soco no robô e pilota o drone. */
  assemble: 6,
  tune: 8,
  pack: 8,
  spar: 10,
  fly: 9,
  /** No ateliê: dá uma tesourada, guia o pano na máquina, martela a armadura, acende o traje, borda e prova o traje no manequim. */
  cut: 6,
  sew: 6,
  forge: 9,
  wire: 8,
  design: 8,
  fit: 7,
  /** Na academia: agacha com a barra nas costas; e pula no puxador, puxa os pesos e é erguido por eles. */
  lift: 14,
  pull: 16,
  /** No estande: ergue a arma, atira três vezes, baixa e confere o alvo. Os instantes estão em RIFLE_TIMES e BOW_TIMES. */
  rifle: 14,
  bow: 16,
  /** Na sala de cardio: uma volta dos pedais. Na esteira, vale a corrida. */
  pedal: 12,
  /** Na sala de circuito: uma onda da corda; e joga o pneu para a frente. Os instantes estão em FLIP_TIMES. */
  ropes: 8,
  flip: 20,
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

/** Os quadros destas animações, na numeração da folha completa. */
const framesOf = (clips: readonly Clip[]): number[] =>
  clips.flatMap((clip) => Array.from({ length: CLIPS[clip].length }, (_, i) => CLIPS[clip].start + i));

/**
 * Animações em que o corpo todo muda com a energia. Nas outras, só o rosto mudaria, e isso mal se vê nas fotos.
 */
const MOOD_CLIPS: readonly Clip[] = ['walk', 'away', 'toward', 'run', 'runAway', 'runToward', 'ride'];
/** As de quem está em um trabalho que não combina com ele. */
const DISSATISFIED_CLIPS: readonly Clip[] = [
  'run', 'ride', 'inspect', 'valve', 'fetch', 'pan', 'cook', 'serve', 'carry', 'carryAway', 'carryToward',
];
/** As do casal no quarto. */
const ROMANCE_CLIPS: readonly Clip[] = ['chat', 'kiss', 'climb'];
/** As do depósito, as do ambiente clínico e as da mesa, que serve aos dois. */
const STORAGE_CLIPS: readonly Clip[] = ['drawer', 'tin', 'pills'];
const CLINIC_CLIPS: readonly Clip[] = ['browse', 'ponder'];
const LAB_CLIPS: readonly Clip[] = ['compute', 'examine', 'goggles', 'shock', 'recover'];
const FACTORY_CLIPS: readonly Clip[] = ['assemble', 'tune', 'pack', 'spar', 'fly'];
const ATELIER_CLIPS: readonly Clip[] = ['cut', 'sew', 'forge', 'wire', 'design', 'fit'];
const GYM_CLIPS: readonly Clip[] = ['lift', 'pull'];
const RANGE_CLIPS: readonly Clip[] = ['rifle', 'bow'];
const CARDIO_CLIPS: readonly Clip[] = ['pedal'];
const CIRCUIT_CLIPS: readonly Clip[] = ['ropes', 'flip'];
const DESK_CLIPS: readonly Clip[] = ['settle', 'write'];
/**
 * As fotos de um Red, no modo de imagens, são divididas em folhas: uma comum, que serve a todos os jeitos, e uma pequena
 * por jeito. Repetir a folha inteira para cada um multiplicaria a memória. As do casal, do depósito, do ambiente clínico, do laboratório, da fábrica, do ateliê, da academia, do estande, da bicicleta, da sala de circuito e da mesa
 * só são pedidas quando alguém precisa delas.
 */
export type SheetPart = 'common' | ExtraPart | Mood;
/** As folhas que poucos usam, pedidas só na hora. */
export const EXTRA_PARTS = ['romance', 'storage', 'clinic', 'lab', 'desk', 'factory', 'atelier', 'gym', 'range', 'cardio', 'circuit'] as const;
export type ExtraPart = (typeof EXTRA_PARTS)[number];
const COMMON_CLIPS = (Object.keys(LENGTHS) as Clip[]).filter((clip) => !MOOD_CLIPS.includes(clip) && !ROMANCE_CLIPS.includes(clip)
  && !STORAGE_CLIPS.includes(clip) && !CLINIC_CLIPS.includes(clip) && !LAB_CLIPS.includes(clip) && !DESK_CLIPS.includes(clip)
  && !FACTORY_CLIPS.includes(clip) && !ATELIER_CLIPS.includes(clip) && !GYM_CLIPS.includes(clip) && !RANGE_CLIPS.includes(clip) && !CARDIO_CLIPS.includes(clip) && !CIRCUIT_CLIPS.includes(clip));
const CLIPS_IN: Record<SheetPart, readonly Clip[]> = {
  common: COMMON_CLIPS, healthy: MOOD_CLIPS, tired: MOOD_CLIPS, exhausted: MOOD_CLIPS, dissatisfied: DISSATISFIED_CLIPS,
  romance: ROMANCE_CLIPS, storage: STORAGE_CLIPS, clinic: CLINIC_CLIPS, lab: LAB_CLIPS, desk: DESK_CLIPS, factory: FACTORY_CLIPS, atelier: ATELIER_CLIPS, gym: GYM_CLIPS, range: RANGE_CLIPS, cardio: CARDIO_CLIPS, circuit: CIRCUIT_CLIPS,
};
/** Os quadros que vão em cada folha. */
export const PART_FRAMES: Record<SheetPart, readonly number[]> = {
  common: framesOf(COMMON_CLIPS), healthy: framesOf(MOOD_CLIPS), tired: framesOf(MOOD_CLIPS), exhausted: framesOf(MOOD_CLIPS),
  dissatisfied: framesOf(DISSATISFIED_CLIPS), romance: framesOf(ROMANCE_CLIPS),
  storage: framesOf(STORAGE_CLIPS), clinic: framesOf(CLINIC_CLIPS), lab: framesOf(LAB_CLIPS), desk: framesOf(DESK_CLIPS), factory: framesOf(FACTORY_CLIPS), atelier: framesOf(ATELIER_CLIPS), gym: framesOf(GYM_CLIPS), range: framesOf(RANGE_CLIPS), cardio: framesOf(CARDIO_CLIPS), circuit: framesOf(CIRCUIT_CLIPS),
};
/** Esta folha tem esta animação? */
export const partHas = (part: SheetPart, clip: Clip): boolean => CLIPS_IN[part].includes(clip);
/** O jeito fotografado em cada folha. */
export const moodIn = (part: SheetPart): Mood => (part === 'common' || isExtra(part) ? 'healthy' : part);
/** É uma das folhas pedidas só na hora? */
export const isExtra = (part: SheetPart): part is ExtraPart => (EXTRA_PARTS as readonly SheetPart[]).includes(part);

/** Segundos de um ciclo de quem está parado: longo, para o jeito de ficar em pé não parecer relógio. */
export const IDLE_SECONDS = 9.6;
/**
 * Instantes das fotos de `ride`. São 10 fotos para quase 10 segundos: juntas onde o corpo se mexe
 * (troca a perna de apoio, vira a cabeça) e raras onde ele fica quieto.
 */
const RIDE_TIMES = [0, 0.13, 0.19, 0.32, 0.45, 0.51, 0.6, 0.66, 0.84, 0.95];
/** Os de `drink`: mais fotos ao se curvar e ao se endireitar. */
const DRINK_TIMES = [0, 0.05, 0.1, 0.16, 0.34, 0.5, 0.66, 0.79, 0.85, 0.91];
/** Os de `spar`: mais fotos no soco. */
const SPAR_TIMES = [0, 0.1, 0.19, 0.36, 0.44, 0.48, 0.52, 0.61, 0.68, 0.88];
/** Os de `pistol` e `laser`: uma foto logo depois de cada tiro (SHOTS, em rangeMachines.ts); no arco, também a flecha na mão, encaixada e a corda puxada. */
const RIFLE_TIMES = [0, 0.08, 0.13, 0.19, 0.289, 0.33, 0.429, 0.47, 0.569, 0.61, 0.72, 0.78, 0.86, 0.93];
const BOW_TIMES = [0, 0.097, 0.156, 0.222, 0.249, 0.317, 0.376, 0.442, 0.469, 0.537, 0.596, 0.662, 0.689, 0.76, 0.84, 0.94];
/** Os de `flip`: quase todos enquanto ergue o pneu e o empurra. */
const FLIP_TIMES = [0, 0.045, 0.1, 0.15, 0.2, 0.285, 0.315, 0.345, 0.375, 0.405, 0.435, 0.475, 0.52, 0.6, 0.68, 0.74, 0.795, 0.85, 0.92, 0.975];
/** Trecho de `drink` em que o botão está apertado e há água no bebedouro. */
export const DRINK_JET = { from: 0.12, to: 0.78 };
/** Animações de fotos em instantes desiguais. */
const TIMES: Partial<Record<Clip, number[]>> = { ride: RIDE_TIMES, drink: DRINK_TIMES, spar: SPAR_TIMES, rifle: RIFLE_TIMES, bow: BOW_TIMES, flip: FLIP_TIMES };

/** Têm começo e fim, em vez de se repetir. */
const ENDING: ReadonlySet<Clip> = new Set<Clip>(['fetch', 'pan', 'serve', 'take', 'sit', 'sitAway', 'drink', 'slide', 'squat', 'kiss', 'climb', 'drawer', 'tin', 'pills', 'settle', 'browse', 'ponder', 'examine', 'goggles', 'recover', 'flip']);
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
/** O jeito com que ele aparece nesta animação. A grávida anda sempre como quem está exausto (regra do dono). */
export const moodShown = (look: Look, clip: Clip, mood: Mood): Mood =>
  (look.pregnant && isTravelling(clip) ? 'exhausted' : mood);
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
