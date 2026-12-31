// Lugares que um Red pode reservar só para si, em qualquer ambiente. Aqui ficam só os tipos: quem diz onde cada lugar
// está é o arquivo do ambiente (bedroom.ts, powerRoom.ts, waterRoom.ts e kitchen.ts).

/** Que tipo de lugar é. O nome é também o que o desenho usa para saber a pose de quem está nele. */
export type SpotKind =
  // Quarto: cama de baixo, cama de cima e armário
  | 'lower' | 'upper' | 'closet'
  // Sala de energia: dentro da roda
  | 'wheel'
  // Sala de água: diante do filtro, com as mãos no registro, no bebedouro e no banheiro
  | 'filter' | 'valve' | 'fountain' | 'toilet'
  // Cozinha: geladeira, sanduicheira, buffet e as cadeiras da frente e de trás da mesa
  | 'fridge' | 'stove' | 'buffet' | 'stoolFront' | 'stoolBack';

/** Um lugar que se reserva: cama, roda, cadeira, armário... */
export interface Spot {
  kind: SpotKind;
  /** Onde se para para usá-lo. */
  x: number;
}

/** O mesmo lugar, com a profundidade em que se para, contada a partir do vidro. */
export interface PlacedSpot extends Spot { depth: number }
