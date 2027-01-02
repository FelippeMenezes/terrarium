// Tipos da simulação. Nada aqui (nem em src/sim) conhece Phaser ou React.

import type { AtelierTask, CircuitTask, ClinicTask, FactoryTask, GymTask, LabTask, SeatKind, SpotKind, StorageTask } from './furniture/index.ts';
import type { Attributes } from './residents/attributes.ts';
import type { Food } from './residents/food.ts';
import type { Build, Gender, Outfit } from './residents/wardrobe.ts';

/** O que um Red faz. Quase todas são também o tipo da sala em que se faz aquilo (`ROOMS`, em furniture/modules.ts). */
export type Activity =
  /** Ficar à toa, em pé, na sala vazia. */
  | 'idle'
  /** Só tipo de sala: a vazia feita de vidro. Quem está nela fica à toa (`idle`). */
  | 'glass'
  /** Só tipo de sala: a de vidro com a tampa por onde chegam os Reds. Quem está nela também fica à toa. */
  | 'entrance'
  /** Só tipo de sala: a de localização de novos Reds, com um radar de enfeite. Quem está nela também fica à toa. */
  | 'radar'
  /** Abrir gavetas e armários e escrever à mesa, no depósito. Os itens guardados nele ainda não existem. */
  | 'storage'
  /** Olhar as cartelas, pensar diante do relógio e do esqueleto e escrever, à mesa, no ambiente clínico. O que a pesquisa rende ainda não existe. */
  | 'clinic'
  /** Analisar o computador quântico, pensar diante do telão e testar o raio crescedor, no laboratório. O que a pesquisa rende ainda não existe. */
  | 'lab'
  /** Revezar-se nos seis postos da fábrica de armas. As armas, como itens do jogo, ainda não existem. */
  | 'factory'
  /** Revezar-se nos seis postos do ateliê. Os trajes, como itens do jogo, ainda não existem. */
  | 'atelier'
  /** Revezar-se nos dois aparelhos da academia, para desenvolver o Vigor. Quanto se ganha é regra do dono: ver residents/training.ts. */
  | 'gym'
  /** Atirar no alvo, para desenvolver a Observação. Quanto se ganha é regra do dono: ver residents/training.ts. */
  | 'range'
  /** Correr na esteira ou pedalar na bicicleta ergométrica, para desenvolver a Estamina. Idem. */
  | 'cardio'
  /** Revezar-se na corda e no pneu, na sala de circuito, para desenvolver a Agilidade. Idem. */
  | 'circuit'
  /** Ficar à toa no quarto, sem sair dele, por ordem do jogador. Quem só passa pelo quarto continua `idle`. */
  | 'bedroom'
  /** Correr nas rodas de hamster, para gerar energia elétrica. Não confundir com `Resident.energy`, a disposição dele. */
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
  | 'eat';

/** Os cortes que o jogador pode escolher: curto, comprido, cacheado ou coque. */
export type CommonHair = 'short' | 'long' | 'curly' | 'bun';
/** Todos os cortes. O ondulado, muito comprido, é só da Aninha (setup/aninha.ts), e por isso não aparece no painel. */
export type HairStyle = CommonHair | 'wavy';

/** A aparência de um Red. As cores são textos no formato #rrggbb. */
export interface Look {
  gender: Gender;
  build: Build;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  /** A cor das pontas do cabelo. Sem ela, ele é de uma cor só. */
  hairTips?: string;
  /** A cor dos olhos. Sem ela, são castanhos bem escuros. */
  eyes?: string;
  /** Ri de boca aberta quando está à toa e saudável. */
  grin?: boolean;
  outfit: Outfit;
  /** Não usa o Uniforme por baixo da roupa. Só a Aninha (pedido do dono). */
  noUniform?: boolean;
  /** Está com barriga de grávida. Quando e como a gravidez acaba, o dono ainda vai definir. */
  pregnant?: boolean;
}

/** Um dos Reduzidos, ou Reds: as pessoas encolhidas que moram no aquário. */
export interface Resident {
  id: number;
  name: string;
  look: Look;
  /** A disposição dele, de 0 a 100. Diz o jeito dele (mood.ts). A regra que a muda ainda não existe. */
  energy: number;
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
  /** Lugar reservado nesta viagem. null: nenhum, está em pé em um ponto qualquer. */
  spot: SpotKind | null;
  /** A comida que pegou na geladeira, cozinha e leva até o buffet; ou a que pegou no buffet, para comer. */
  meal: Food | null;
  /** Ela já passou pela frigideira. */
  cooked: boolean;
  /** A cadeira em que está, ou de que ainda se levanta: as da cozinha e a de escritório. No ambiente clínico, também os lugares em pé a que se chega por um caminho próprio. */
  stool: SeatKind | null;
  /** Meio do módulo dessa cadeira, no mapa. Na cozinha, também o do buffet em que se serve. */
  tableAt: number;
  /**
   * Meio do módulo em que trabalha em dupla, no mapa. Só vale enquanto cozinha, cuida do depósito, pesquisa
   * ou treina. Na fábrica e no ateliê, em que todos formam um grupo só, é o meio da sala.
   */
  moduleAt: number;
  /** O que faz, ou vai fazer, no depósito, no ambiente clínico, no laboratório, na fábrica, no ateliê, na academia ou na sala de circuito. Só vale lá. */
  task: StorageTask | ClinicTask | LabTask | FactoryTask | AtelierTask | GymTask | CircuitTask;
  /** Quantas séries já completou na academia, na vida toda. */
  sets: number;
  /** E na sala de cardio. */
  cardioSets: number;
  /** E na de circuito. */
  circuitSets: number;
  /** Quantas rodadas de tiro já completou no estande, na vida toda. */
  rounds: number;
  /** O encontro no quarto: o `id` do par, o meio do beliche deles no mapa e o lado em que fica (-1 = esquerda). null: sem par. */
  romance: { partner: number; bunk: number; side: -1 | 1 } | null;
  /** Vem direto do lugar anterior para este (arrivalPath). false: já chegou a ela, e o caminho que vale é o da saída (SEAT_PATHS). */
  served: boolean;
  /** Quanto já andou desse caminho. */
  tucked: number;
  /** 0 = em pé, diante da cadeira; 1 = sentado. */
  seated: number;
  previousSeated: number;
  /** Corre, em vez de andar: ver isRunner, em world/pace.ts. */
  running: boolean;
  /** Total já caminhado. Move as pernas na animação. */
  walked: number;
  /** Posição no passo anterior, usada pelo desenho para suavizar o movimento. */
  previousX: number;
  previousFloor: number;
  previousDepth: number;
  previousWalked: number;
  activity: Activity;
  targetX: number;
  targetFloor: number;
  targetDepth: number;
  /** Profundidade em que atravessa as salas nesta viagem. */
  lane: number;
  /** Vai em linha reta até o destino, sem passar pela faixa de travessia. Só onde não há nada no meio. */
  direct: boolean;
  /** Já saiu do lugar da atividade anterior e está na faixa de travessia. */
  onLane: boolean;
  /** Sala para onde o jogador o mandou, enquanto ele ainda sai do banheiro ou da cama. Nos outros casos parte na hora, e fica null. */
  sentTo: Stop | null;
  /** Ainda não passou pela tampa da sala de entrada: espera do lado de fora ou está no meio dela. */
  entering: boolean;
  /** Viagens de elevador que faltam até o destino. */
  route: Stop[];
  state: 'moving' | 'doing';
  /** Segundos que faltam para terminar a atividade atual. */
  remaining: number;
  /** Há quantos segundos está fazendo o que faz. */
  elapsed: number;
}

/** Uma viagem de elevador: em qual entrar e em que andar sair. */
export interface Stop { x: number; floor: number }

export type NewResident = Pick<Resident, 'name' | 'look' | 'attributes'>;
