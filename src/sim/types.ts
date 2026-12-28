// Tipos da simulação. Nada aqui (nem em src/sim) conhece Phaser ou React.

export type Personality = 'glutton' | 'lazy' | 'social' | 'grumpy';
export type Activity = 'eat' | 'sleep' | 'party';

/** Satisfação de 0 a 100: 100 = ótimo, 0 = situação crítica. */
export interface Needs {
  food: number;
  energy: number;
  fun: number;
}

export type HairStyle = 'short' | 'long' | 'curly' | 'bun';

export interface Look {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
}

/** Um dos Reduzidos, ou Reds: as pessoas encolhidas que moram no aquário. */
export interface Resident {
  id: number;
  name: string;
  personality: Personality;
  look: Look;
  needs: Needs;
  /** Posição horizontal, em unidades do mundo. */
  x: number;
  /** Andar: 0 é o de cima. Fica fracionado dentro do elevador. */
  floor: number;
  /** Distância da frente da sala: 0 é junto ao vidro; cresce para o fundo. */
  depth: number;
  /** Reservou uma cama nesta viagem. Falso = dorme no tapete. */
  hasBed: boolean;
  leavingBed: boolean;
  /** 0 = em pé, junto à cama; 1 = deitado. */
  inBed: number;
  /** Total já caminhado. Move as pernas na animação. */
  walked: number;
  /** Posição no passo anterior, usada pelo desenho para suavizar o movimento. */
  previousX: number;
  previousFloor: number;
  previousDepth: number;
  previousWalked: number;
  previousInBed: number;
  activity: Activity;
  targetX: number;
  targetFloor: number;
  targetDepth: number;
  /** Profundidade em que atravessa as salas nesta viagem. */
  lane: number;
  /** Já saiu do lugar da atividade anterior e está na faixa de travessia. */
  onLane: boolean;
  /** Viagens de elevador que faltam até o destino. */
  route: Stop[];
  state: 'moving' | 'doing';
  /** Segundos que faltam para terminar a atividade atual. */
  remaining: number;
}

/** Uma viagem de elevador: em qual entrar e em que andar sair. */
export interface Stop { x: number; floor: number }

export type NewResident = Pick<Resident, 'name' | 'personality' | 'look'>;
