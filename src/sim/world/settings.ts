// Os números da simulação: velocidades, durações e chances. Ajustar o ritmo do jogo é mexer aqui, sem tocar nas regras.

/** Quantos Reds cabem no aquário. */
export const MAX_RESIDENTS = 400;
/** A simulação anda em passos fixos de 0,1 s, seja qual for o FPS da tela. */
export const STEP_SECONDS = 0.1;

/** Uma duração sorteada, em segundos: pelo menos `least`, e até `extra` a mais. */
export interface Duration { least: number; extra: number }

// ---- Andar pelo aquário ----

/** Unidades do mundo por segundo. */
export const WALK_SPEED = 60;
/** A mesma medida, para quem corre. */
export const RUN_SPEED = 145;
/** O exausto anda e corre 20% mais devagar (regra do dono). */
export const EXHAUSTED_PACE = 0.8;
/** Andares por segundo. */
export const ELEVATOR_SPEED = 0.9;
/** Distância mínima da borda da sala onde alguém para. */
export const WALL_MARGIN = 75;
/** Entre que profundidades se atravessam as salas, antes dos móveis. */
export const LANES = { from: 14, to: 80 };

// ---- Trabalho e cozinha ----

/** Um turno na roda, no filtro ou no registro. Ele recomeça até o jogador tirar o Red de lá. */
export const WORK_SECONDS: Duration = { least: 45, extra: 45 };
/** Segundos para pegar algo na geladeira. É fixo: a porta e a mão seguem este relógio (fridgeDoor.ts). */
export const FRIDGE_SECONDS = 3.6;
/** Segurar o cabo e pôr a comida na frigideira, ou tirá-la e soltar o cabo. Fixo, como o da geladeira. */
export const PAN_SECONDS = 1.3;
/** Quanto se cozinha sozinho, contando as duas pontas acima. Com um parceiro, quem dita é ele: ver kitchenRoutine.ts. */
export const COOK_SECONDS: Duration = { least: 8, extra: 6 };
/** Segundos para pôr a comida no buffet. Também é fixo: a pose tem começo e fim. */
export const SERVE_SECONDS = 2.8;
/** Quantos trabalham juntos em cada módulo da cozinha, do depósito, do ambiente clínico e do laboratório (regra do dono). */
export const WORKERS_PER_MODULE = 2;
/** Segundos à mesa, comendo. */
export const EAT_SECONDS: Duration = { least: 12, extra: 6 };
/** Segundos para se sentar ou se levantar da cadeira. */
export const SIT_SECONDS = 1.2;

// ---- Depósito ----

/** Segundos para abrir e fechar uma gaveta, uma lata ou uma tampinha. É fixo: o móvel e a mão seguem este relógio (storageDoors.ts). */
export const SEARCH_SECONDS = 4.2;
/** Quanto se escreve à mesa, sozinho. Com um parceiro, quem dita é ele: ver workRounds.ts. */
export const WRITE_SECONDS: Duration = { least: 10, extra: 6 };

// ---- Ambiente clínico ----

/** Segundos olhando as cartelas, e pensando diante do relógio e do esqueleto. São fixos: as poses seguem estes relógios. */
export const BROWSE_SECONDS = 6;
export const PONDER_SECONDS = 9;

// ---- Laboratório ----

/** Segundos analisando o computador quântico, e no teste do raio, com pôr e tirar os óculos (os tempos dele estão em ZAP, em growthRay.ts). */
export const QUANTUM_SECONDS = 8;
export const RAY_SECONDS = 10.4;
/** Quanto se pensa diante do telão, sozinho. Com um parceiro, quem dita é ele: ver workRounds.ts. */
export const COMPUTE_SECONDS: Duration = { least: 9, extra: 5 };

// ---- Fábrica de armas, ateliê, academia e sala de circuito ----

/** Segundos em cada posto (regra do dono), nas quatro salas: seis postos na fábrica e no ateliê, dois aparelhos em cada módulo da academia e dois exercícios na de circuito. Com a sala cheia, é o mínimo: ver shiftRoutine.ts. */
export const SHIFT_SECONDS = 5;

// ---- Sala de cardio ----

/** Uma série na esteira ou na bicicleta (proposta do Claude). O Red emenda uma na outra, sem sair do aparelho. */
export const CARDIO_SECONDS = 5;

// ---- Estande de tiro ----

/** Segundos de uma rodada: erguer a arma, três tiros, baixar e ver o alvo ser trocado. Proposto pelo Claude. É fixo: a pose e o alvo seguem este relógio (rangeMachines.ts). */
export const ROUND_SECONDS = 6;

// ---- Paradas rápidas, na sala de água ----

/** Segundos no bebedouro. É fixo: a pose e o jato seguem este relógio (fountains.ts). */
export const DRINK_SECONDS = 7;

// ---- Chegada de Reds novos ----

/** De quanto em quanto tempo alguém encolhido chega ao aquário (regra do dono: 5 minutos). */
export const ARRIVAL_SECONDS = 5 * 60;
/** Segundos para desenroscar e tirar a tampa da entrada; para pôr de volta, o mesmo. */
export const HATCH_SECONDS = 4;

// ---- Ficar à toa e escolher a sala ----

/** Quanto dura o que não tem tempo próprio: ficar à toa. */
export const REST_SECONDS: Duration = { least: 4, extra: 5 };
/** O Red escolhe entre as salas mais próximas, para não lotar sempre a mesma. */
export const NEARBY_ROOMS = 4;
