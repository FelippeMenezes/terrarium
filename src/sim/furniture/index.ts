// O tamanho e o lugar de cada móvel, em cada tamanho de sala: a fonte única das medidas do jogo.
//
// A simulação (lugares de trabalho, cadeiras e obstáculos), a luz dos Reds e a ferramenta que gera a arte (tools/bake)
// leem estes mesmos números. Todo `x` é a partir do meio da sala, ou do módulo, quando o comentário diz; toda
// profundidade (`depth`), a partir do vidro. Mudou algo? Rode "npm run bake:rooms".
//
// Este arquivo é só a porta de entrada: quem precisa de um móvel importa daqui, sem saber em que arquivo ele mora.

export * from './modules.ts';
export * from './spots.ts';
export * from './bedroom.ts';
export * from './installations.ts';
export * from './exhaust.ts';
export * from './powerRoom.ts';
export * from './waterRoom.ts';
export * from './kitchen.ts';
export * from './entrance.ts';
export * from './storage.ts';
export * from './clinic.ts';
export * from './lab.ts';
export * from './radarRoom.ts';
export * from './factory.ts';
export * from './atelier.ts';
export * from './gym.ts';
export * from './cardio.ts';
export * from './range.ts';
export * from './circuit.ts';
export * from './ownPaths.ts';
export * from './workSpots.ts';
export * from './obstacles.ts';
