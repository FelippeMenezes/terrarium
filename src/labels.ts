// Os nomes que o jogador lê, em português. No código tudo tem nome em inglês, e aqui cada um ganha o seu texto. `Record` diz ao
// TypeScript que a lista precisa estar completa: uma roupa nova sem nome aqui nem compila.

import type { AttributeId } from './sim/residents/attributes.ts';
import type { Mood } from './sim/residents/mood.ts';
import type { Build, ClothesId, Gender, Slot } from './sim/residents/wardrobe.ts';
import type { Activity, CommonHair } from './sim/types.ts';

export const MOOD_LABELS: Record<Mood, string> = {
  healthy: 'Saudável',
  tired: 'Cansado',
  exhausted: 'Exausto',
  dissatisfied: 'Insatisfeito',
};

export const HAIR_STYLE_LABELS: Record<CommonHair, string> = {
  short: 'Curto',
  long: 'Comprido',
  curly: 'Cacheado',
  bun: 'Coque',
};

export const ACTIVITY_LABELS: Record<Activity, string> = {
  eat: 'comer',
  bedroom: 'ficar no quarto',
  idle: 'ficar à toa',
  generate: 'gerar energia',
  glass: 'ficar à toa',
  entrance: 'ficar à toa',
  radar: 'ficar à toa',
  storage: 'cuidar do depósito',
  clinic: 'pesquisar a saúde dos Reds',
  lab: 'pesquisar tecnologia',
  factory: 'fabricar armas',
  atelier: 'fazer roupas e armaduras',
  gym: 'treinar na academia',
  cardio: 'treinar na sala de cardio',
  circuit: 'treinar na sala de circuito',
  range: 'treinar tiro ao alvo',
  water: 'tratar a água',
  cook: 'cozinhar',
  drink: 'beber água',
  toilet: 'ir ao banheiro',
};

export const GENDER_LABELS: Record<Gender, string> = {
  female: 'Feminino',
  male: 'Masculino',
};

export const BUILD_LABELS: Record<Build, string> = {
  athletic: 'Atlético',
  slim: 'Magro',
  heavy: 'Gordo',
};

export const SLOT_LABELS: Record<Slot, string> = {
  top: 'Parte de cima',
  bottom: 'Parte de baixo',
  shoes: 'Calçado',
};

/** Sem nada por cima do Uniforme, que todo Red veste. */
export const ONLY_UNIFORM = 'Só o uniforme';

export const CLOTHES_LABELS: Record<ClothesId, string> = {
  'tee-basic': 'Camiseta básica',
  'tee-vneck': 'Camiseta gola V',
  'tee-oversized': 'Camiseta larga',
  'tank-basic': 'Regata básica',
  'tank-racer': 'Regata nadador',
  'tank-jersey': 'Regata de basquete',
  'puffer-jacket': 'Jaqueta acolchoada',
  pants: 'Calça',
  shorts: 'Bermuda',
  sneakers: 'Tênis',
  flats: 'Sapatilha',
  'flip-flops': 'Chinelo',
};

/** As iniciais, nesta ordem, formam VALORES (há um teste). */
export const ATTRIBUTE_LABELS: Record<AttributeId, string> = {
  vigor: 'Vigor',
  agility: 'Agilidade',
  charm: 'Lábia',
  observation: 'Observação',
  reasoning: 'Raciocínio',
  stamina: 'Estamina',
  luck: 'Sorte',
};
