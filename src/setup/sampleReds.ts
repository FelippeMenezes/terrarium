// Os Reds que já estão no aquário quando o jogo abre: nome, personalidade e aparência variados, sem sorteio.

import { HAIRS, SKINS } from '../sim/residents/newResident.ts';
import { BUILDS, clothesFor, type Gender, type Slot, WARDROBE, type Worn } from '../sim/residents/wardrobe.ts';
import type { HairStyle, NewResident, Personality } from '../sim/types.ts';

/** Alternam entre nomes de mulher e de homem: ver `sampleRed`. */
const NAMES = [
  'Ana', 'Beto', 'Cida', 'Davi', 'Elza', 'Fábio', 'Gina', 'Hugo', 'Iara', 'Joca',
  'Kátia', 'Léo', 'Mara', 'Nilo', 'Olga', 'Pepe', 'Rita', 'Saulo', 'Tina', 'Vito',
];
const HAIR_STYLES: HairStyle[] = ['long', 'short', 'bun', 'curly'];
const PERSONALITIES: Personality[] = ['glutton', 'lazy', 'social', 'grumpy'];

/** O item desta posição. Passou do fim da lista, recomeça do primeiro. */
const pick = <T>(list: T[], index: number): T => list[index % list.length]!;

/** Uma peça que serve, variando o modelo e a cor. */
function wear(slot: Slot, gender: Gender, index: number): Worn {
  const options = clothesFor(slot, gender);
  const item = pick(options, index);
  // A cada volta na lista, muda a cor: senão cada modelo sairia sempre na mesma.
  return { item, color: pick(WARDROBE[item].colors, index + Math.floor(index / options.length)) };
}

/** Visuais iniciais diferentes. Cada um ocupa memória de imagem, por isso se repetem. */
const SAMPLE_LOOKS = 24;

/** O Red que ocupa esta posição na fila de chegada. A mesma posição dá sempre o mesmo Red. */
export function sampleRed(position: number): NewResident {
  const index = position % SAMPLE_LOOKS;
  const gender: Gender = index % 2 ? 'male' : 'female';
  return {
    name: pick(NAMES, position),
    personality: pick(PERSONALITIES, index),
    look: {
      gender,
      build: pick(BUILDS, (index >> 1) + Math.floor(index / 6)),
      skin: pick(SKINS, index * 3 + 1),
      hair: pick(HAIRS, index + (index >> 2)),
      hairStyle: pick(HAIR_STYLES, index + (index >> 2)),
      outfit: {
        top: wear('top', gender, index), bottom: wear('bottom', gender, index >> 1),
        shoes: wear('shoes', gender, index >> 2),
      },
    },
  };
}
