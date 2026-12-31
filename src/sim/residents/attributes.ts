// Os VALORES: as sete habilidades de um Red, inspiradas no S.P.E.C.I.A.L. do Fallout. As iniciais em português formam a
// palavra. Por enquanto, dizem de que trabalho o Red gosta (mood.ts) e quem dá a vez nas salas
// de energia e de água (world/workPosts.ts).

/** Na ordem das letras de VALORES. Entre parênteses, a equivalente do Fallout. */
export const ATTRIBUTE_IDS = [
  /** Vigor (força). */
  'vigor',
  /** Agilidade (agilidade). */
  'agility',
  /** Lábia (carisma). */
  'charm',
  /** Observação (percepção). */
  'observation',
  /** Raciocínio (inteligência). */
  'reasoning',
  /** Estamina (resistência). Não confundir com `Resident.energy`, a disposição do momento. */
  'stamina',
  /** Sorte (sorte). */
  'luck',
] as const;
export type AttributeId = (typeof ATTRIBUTE_IDS)[number];
/** Quantos pontos o Red tem em cada habilidade. */
export type Attributes = Record<AttributeId, number>;

/** Até onde uma habilidade pode chegar ao longo da vida. */
export const MAX_ATTRIBUTE = 10;
/** Todo Red chega no primeiro nível. A regra para subir ainda não existe. */
export const FIRST_LEVEL = 1;
/** O nível mais alto. */
export const MAX_LEVEL = 99;

/** Pontos que o jogador reparte ao criar um Red. */
export const STARTING_POINTS = 8;
/** Na criação, uma habilidade recebe no máximo isto... */
export const MAX_STARTING = 2;
/** ...e só esta quantidade delas pode receber o máximo. */
export const MAX_FAVORITES = 2;

/** Nenhum ponto em nada: é daqui que o jogador começa a repartir. */
export const NO_ATTRIBUTES: Attributes = { vigor: 0, agility: 0, charm: 0, observation: 0, reasoning: 0, stamina: 0, luck: 0 };

/** A soma dos pontos de todas as habilidades. */
export const pointsOf = (attributes: Attributes): number => ATTRIBUTE_IDS.reduce((sum, id) => sum + attributes[id], 0);

/** Quantos pontos ainda faltam repartir. */
export const pointsLeft = (attributes: Attributes): number => STARTING_POINTS - pointsOf(attributes);

/** Quantas habilidades já receberam o máximo da criação. */
const favorites = (attributes: Attributes): number => ATTRIBUTE_IDS.filter((id) => attributes[id] === MAX_STARTING).length;

/** Na criação, dá para pôr mais um ponto nesta habilidade? */
export function canRaise(attributes: Attributes, id: AttributeId): boolean {
  const next = attributes[id] + 1;
  if (pointsLeft(attributes) <= 0 || next > MAX_STARTING) return false;
  return next < MAX_STARTING || favorites(attributes) < MAX_FAVORITES;
}

/** Estes pontos seguem as regras de quem acaba de chegar, com todos eles repartidos? */
export const isFairStart = (attributes: Attributes): boolean =>
  ATTRIBUTE_IDS.every((id) => Number.isInteger(attributes[id]) && attributes[id] >= 0 && attributes[id] <= MAX_STARTING)
  && pointsLeft(attributes) === 0 && favorites(attributes) <= MAX_FAVORITES;
