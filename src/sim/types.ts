// Tipos da simulação. Nada aqui (nem em src/sim) conhece Phaser ou React.

import type { SpotKind, StoolKind } from './furniture/index.ts';
import type { Attributes } from './residents/attributes.ts';
import type { Food } from './residents/food.ts';
import type { Build, Gender, Outfit } from './residents/wardrobe.ts';

/** Guloso, preguiçoso, sociável ou ranzinza. Muda o rosto e o jeito de se mexer. */
export type Personality = 'glutton' | 'lazy' | 'social' | 'grumpy';
/** O que um Red faz. Quase todas são também o tipo da sala em que se faz aquilo (`ROOMS`, em furniture/modules.ts). */
export type Activity =
  /** Dormir, no quarto. */
  | 'sleep'
  /** Ficar à toa, em pé, na sala vazia. */
  | 'idle'
  /** Só tipo de sala: a vazia feita de vidro. Quem está nela fica à toa (`idle`). */
  | 'glass'
  /** Correr nas rodas de hamster, para gerar energia elétrica. Não confundir com `Needs.energy`, o descanso do Red. */
  | 'generate'
  /** Cuidar do filtro ou do registro, para tratar a água. */
  | 'water'
  /** Beber no bebedouro, que fica na sala de água. */
  | 'drink'
  /** Ir ao banheiro, que também fica na sala de água. */
  | 'toilet'
  /** Pegar comida na geladeira, cozinhar e pôr no buffet, na cozinha. */
  | 'cook'
  /** Comer à mesa da cozinha. */
  | 'eat'
  /** Festejar. Ainda não há sala para isso. */
  | 'party';

/** Satisfação de 0 a 100: 100 = ótimo, 0 = situação crítica. */
export interface Needs {
  food: number;
  energy: number;
  fun: number;
}

/** Curto, comprido, cacheado ou coque. */
export type HairStyle = 'short' | 'long' | 'curly' | 'bun';

/** A aparência de um Red. As cores são textos no formato #rrggbb. */
export interface Look {
  gender: Gender;
  build: Build;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: Outfit;
}

/** Um dos Reduzidos, ou Reds: as pessoas encolhidas que moram no aquário. */
export interface Resident {
  id: number;
  name: string;
  personality: Personality;
  look: Look;
  needs: Needs;
  /** Os VALORES: as sete habilidades. */
  attributes: Attributes;
  /** De 1 a 99. */
  level: number;
  /** Posição horizontal, em unidades do mundo. */
  x: number;
  /** Andar: 0 é o de cima. Fica fracionado dentro do elevador. */
  floor: number;
  /** Distância da frente da sala: 0 é junto ao vidro; cresce para o fundo. */
  depth: number;
  /** Lugar reservado nesta viagem. null = dorme no tapete. */
  spot: SpotKind | null;
  /** A comida que pegou na geladeira, cozinha e leva até o buffet; ou a que pegou no buffet, para comer. */
  meal: Food | null;
  /** Ela já passou pela frigideira. */
  cooked: boolean;
  /** O que vai vestir diante do armário: o pijama, antes de dormir, ou a roupa do dia, ao acordar. */
  changing: 'nightwear' | 'daywear' | null;
  /** Há quantos segundos espera o armário. Quem espera há mais tempo o usa primeiro. */
  waited: number;
  /** A última roupa do dia, para a próxima ser outra. Ao acordar, já é a que ele vai vestir. */
  dayOutfit: Outfit;
  leavingBed: boolean;
  /** A cadeira da mesa em que está, ou de que ainda se levanta. */
  stool: StoolKind | null;
  /** Meio do módulo em que essa cadeira está, no mapa: uma cozinha tem uma mesa por módulo. */
  tableAt: number;
  /** Quanto já andou do caminho até ela: ver STOOL_PATHS. */
  tucked: number;
  /** 0 = em pé, diante da cadeira; 1 = sentado. */
  seated: number;
  previousSeated: number;
  /** De que lado do beliche está a escada: 1 = direita, -1 = esquerda. Vale até sair da cama. */
  bedSide: 1 | -1;
  /** Dorme de ladinho, encolhido, ou de costas. Sorteado a cada vez que se deita. */
  onSide: boolean;
  /** Escada do beliche: 0 = no chão; 1 = na altura da cama de cima. */
  climbed: number;
  /** 0 = em pé, junto à cama; 1 = deitado. */
  inBed: number;
  /** Acordou com pressa: corre, em vez de andar, até dormir de novo. */
  running: boolean;
  /** Total já caminhado. Move as pernas na animação. */
  walked: number;
  /** Posição no passo anterior, usada pelo desenho para suavizar o movimento. */
  previousX: number;
  previousFloor: number;
  previousDepth: number;
  previousWalked: number;
  previousClimbed: number;
  previousInBed: number;
  activity: Activity;
  targetX: number;
  targetFloor: number;
  targetDepth: number;
  /** Profundidade em que atravessa as salas nesta viagem. */
  lane: number;
  /** Já saiu do lugar da atividade anterior e está na faixa de travessia. */
  onLane: boolean;
  /**
   * Sala para onde o jogador o mandou, enquanto ele ainda troca de roupa para sair do quarto. Nos outros
   * casos ele parte na hora, e isto fica null.
   */
  sentTo: Stop | null;
  /** Viagens de elevador que faltam até o destino. */
  route: Stop[];
  /** 'waiting': parado diante do armário ocupado. */
  state: 'moving' | 'waiting' | 'doing';
  /** Segundos que faltam para terminar a atividade atual. */
  remaining: number;
  /** Há quantos segundos está fazendo o que faz. */
  elapsed: number;
}

/** Uma viagem de elevador: em qual entrar e em que andar sair. */
export interface Stop { x: number; floor: number }

export type NewResident = Pick<Resident, 'name' | 'personality' | 'look' | 'attributes'>;
