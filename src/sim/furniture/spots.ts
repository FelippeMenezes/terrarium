// Lugares que um Red pode reservar só para si, em qualquer ambiente. Aqui ficam só os tipos: quem diz onde cada lugar
// está é o arquivo do ambiente (powerRoom.ts, waterRoom.ts, kitchen.ts, storage.ts, clinic.ts, lab.ts, factory.ts, atelier.ts, gym.ts, range.ts, cardio.ts e circuit.ts).

/** Que tipo de lugar é. O nome é também o que o desenho usa para saber a pose de quem está nele. */
export type SpotKind =
  // Sala de energia: dentro da roda
  | 'wheel'
  // Sala de água: diante do filtro, com as mãos no registro, no bebedouro e no banheiro
  | 'filter' | 'valve' | 'fountain' | 'toilet'
  // Quarto: diante da cama de baixo, cada um do casal de um lado
  | 'bedside'
  // Cozinha: geladeira, sanduicheira, a frente do buffet (quem serve), o lado dele (quem pega) e as cadeiras da mesa
  | 'fridge' | 'stove' | 'buffet' | 'buffetSide' | 'stoolFront' | 'stoolBack'
  // Depósito: diante da gaveta, da lata e dos porta-comprimidos, e a cadeira da mesa
  | 'drawer' | 'tin' | 'pills' | 'desk'
  // Ambiente clínico: diante das cartelas, atrás da maca, e diante do relógio, junto do esqueleto. A mesa é a mesma do depósito (`desk`)
  | 'blisters' | 'watch'
  // Laboratório: o computador quântico, a calculadora e a mira do raio
  | 'quantum' | 'compute' | 'ray'
  // Fábrica de armas: a bancada, o painel da impressora, a esteira, a trena, a frente da impressora e a solda
  | 'bench' | 'panel' | 'belt' | 'spar' | 'print' | 'fly'
  // Ateliê: a tesoura, a máquina de costura, a bigorna, a placa das luzes, a mesa de desenho e o manequim
  | 'cut' | 'sew' | 'forge' | 'wire' | 'design' | 'fit'
  // Academia: a barra de agachar e o puxador
  | 'lift' | 'pull'
  // Estande de tiro: a raia do rifle e a do arco
  | 'rifle' | 'bow'
  // Sala de cardio: a esteira e a bicicleta ergométrica
  | 'treadmill' | 'bike'
  // Sala de circuito: a corda e o pneu
  | 'ropes' | 'flip';

/** Um lugar que se reserva: roda, cadeira, buffet... */
export interface Spot {
  kind: SpotKind;
  /** Onde se para para usá-lo. */
  x: number;
}

/** O mesmo lugar, com a profundidade em que se para, contada a partir do vidro. */
export interface PlacedSpot extends Spot { depth: number }
