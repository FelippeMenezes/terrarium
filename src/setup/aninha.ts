// A Aninha: uma Red como os outros, com as mesmas regras, mas de aparência só dela.

import { WARDROBE, type ClothesId, type Worn } from '../sim/residents/wardrobe.ts';
import type { NewResident } from '../sim/types.ts';
import { sampleRed } from './sampleReds.ts';

const wear = (item: ClothesId, color = 0): Worn => ({ item, color: WARDROBE[item].colors[color]! });

/** O lugar dela na fila dos que já moram no aquário. O primeiro: assim ela existe até em um aquário de um Red só. */
const POSITION = 0;

/** Ela ocupa o lugar de um Red de exemplo, e fica com os VALORES que seriam dele: só o nome e a aparência mudam. */
const ANINHA: NewResident = {
  ...sampleRed(POSITION),
  name: 'Aninha',
  look: {
    gender: 'female',
    build: 'slim',
    skin: '#dc9a78',
    hair: '#6e5543',
    hairTips: '#cfa47a',
    hairStyle: 'wavy',
    eyes: '#5fa04e',
    grin: true,
    outfit: { top: wear('puffer-jacket'), bottom: wear('pants', 1), shoes: wear('sneakers', 1) },
    // A única que não usa o Uniforme (pedido do dono)
    noUniform: true,
  },
};

/**
 * Quem ocupa esta posição quando o jogo abre. Separado de `sampleRed`, que também diz quem chega depois e recomeça do
 * primeiro visual: nela, a Aninha apareceria de novo.
 */
export const startingRed = (position: number): NewResident => (position === POSITION ? ANINHA : sampleRed(position));
