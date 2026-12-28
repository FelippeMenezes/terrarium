// Formato das folhas de sprites dos bonecos. O jogo e a ferramenta que fotografa os
// modelos 3D (tools/bake) leem este mesmo arquivo. Se mudar algo, rode "npm run bake".

/** Tamanho de um quadro em unidades do boneco. O chão fica em GROUND, contando do topo. */
export const FRAME_WIDTH = 64;
export const FRAME_HEIGHT = 78;
export const GROUND = 74;
export const SHEET_COLUMNS = 6;
/** Pixels por unidade nas imagens gravadas. */
export const BAKED_RESOLUTION = 2;

export type Clip = 'walk' | 'ride' | 'eat' | 'dance' | 'sleep' | 'away' | 'toward' | 'lie';
const LENGTHS: Record<Clip, number> = {
  walk: 14,
  ride: 6,
  eat: 10,
  dance: 14,
  sleep: 6,
  /** Andando para o fundo da sala, de costas. */
  away: 10,
  /** Voltando para a frente. */
  toward: 10,
  /** De em pé, junto à cama, até deitado. De trás para frente, é o levantar. */
  lie: 18,
};

/** Primeiro quadro e quantidade de quadros de cada animação, em sequência na folha. */
export const CLIPS = {} as Record<Clip, { start: number; length: number }>;
let next = 0;
for (const clip of Object.keys(LENGTHS) as Clip[]) {
  CLIPS[clip] = { start: next, length: LENGTHS[clip] };
  next += LENGTHS[clip];
}
export const FRAME_COUNT = next;

/** Passagem suave de 0 a 1 enquanto `t` vai de `from` a `to`. */
export function smooth(t: number, from: number, to: number): number {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
}

// Deitar, de 0 (em pé, junto à cama) a 1 (deitado). A pose (poses.ts) e o caminho
// (ResidentMotion.ts) usam estas mesmas curvas, para mãos e corpo andarem juntos.

/** Sobe, com as mãos no colchão, até sentar na beirada. */
export const lieSeat = (t: number) => smooth(t, 0.2, 0.42);
/** Puxa as pernas e escorrega para o meio da cama. */
export const lieSwing = (t: number) => smooth(t, 0.56, 0.76);
/** Tomba para o travesseiro. O modo de imagens gira cada quadro por esta curva. */
export const lieFall = (t: number) => smooth(t, 0.66, 1);
/** Giro do corpo deitado, em radianos, e quanto o quadril anda de lado até lá. */
export const LIE_ROLL = 1.3;
export const LIE_SHIFT = 11;
/** Altura média do quadril de quem está sentado. */
export const LIE_HIP = 9;

export const STEP_REACH = 8.5;
/** Parte do ciclo em que o pé fica no chão. */
export const STANCE = 0.6;

/** Quantas vezes o boneco é ampliado dentro do aquário. */
export const CHARACTER_SCALE = 1.4;
/** Distância percorrida em um ciclo de caminhada. Com ela o pé não "patina". */
export const WALK_CYCLE = ((STEP_REACH * 2) / STANCE) * CHARACTER_SCALE;
export const ORIGIN_Y = GROUND / FRAME_HEIGHT;
