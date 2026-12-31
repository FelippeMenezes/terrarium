// Os Reds que já estão no aquário quando o jogo abre: nome, VALORES e aparência variados, sem sorteio. Só a
// energia deles é sorteada.

import { ATTRIBUTE_IDS, type Attributes, MAX_STARTING } from '../sim/residents/attributes.ts';
import { FULL_ENERGY, HIGH_ENERGY, LOW_ENERGY } from '../sim/residents/mood.ts';
import { HAIRS, SKINS } from '../sim/residents/newResident.ts';
import { BUILDS, clothesFor, type Gender, type Slot, WARDROBE, type Worn } from '../sim/residents/wardrobe.ts';
import type { HairStyle, NewResident } from '../sim/types.ts';

/** Alternam entre nomes de mulher e de homem: ver `sampleRed`. */
const NAMES = [
  'Ana', 'Beto', 'Cida', 'Davi', 'Elza', 'Fábio', 'Gina', 'Hugo', 'Iara', 'Joca',
  'Kátia', 'Léo', 'Mara', 'Nilo', 'Olga', 'Pepe', 'Rita', 'Saulo', 'Tina', 'Vito',
];
const HAIR_STYLES: HairStyle[] = ['long', 'short', 'bun', 'curly'];

/** O item desta posição. Passou do fim da lista, recomeça do primeiro. */
const pick = <T>(list: T[], index: number): T => list[index % list.length]!;

/** Uma peça que serve, variando o modelo e a cor. */
function wear(slot: Slot, gender: Gender, index: number): Worn {
  const options = clothesFor(slot, gender);
  const item = pick(options, index);
  // A cada volta na lista, muda a cor: senão cada modelo sairia sempre na mesma.
  return { item, color: pick(WARDROBE[item].colors, index + Math.floor(index / options.length)) };
}

/**
 * VALORES que mudam de um Red para o outro. Todos têm um ponto em cada habilidade e mais um na mais forte. Na maioria, um
 * ponto da mais fraca passa para uma segunda forte.
 */
function attributesOf(position: number): Attributes {
  const attributes: Attributes = { vigor: 1, agility: 1, charm: 1, observation: 1, reasoning: 1, stamina: 1, luck: 1 };
  const others = ATTRIBUTE_IDS.length - 1;
  const second = pick([...ATTRIBUTE_IDS], position + 1 + (Math.floor(position / ATTRIBUTE_IDS.length) % others));
  // Muda bem mais devagar que a segunda forte: no mesmo ritmo, as combinações logo se repetiriam
  const weakest = pick([...ATTRIBUTE_IDS], position + 1 + (Math.floor(position / (ATTRIBUTE_IDS.length * others)) % others));
  attributes[pick([...ATTRIBUTE_IDS], position)] = MAX_STARTING;
  if (second !== weakest) {
    attributes[second] = MAX_STARTING;
    attributes[weakest] = 0;
  }
  return attributes;
}

/** Visuais iniciais diferentes. Cada um ocupa memória de imagem, por isso se repetem. */
const SAMPLE_LOOKS = 24;

/** O Red que ocupa esta posição na fila de chegada. A mesma posição dá sempre o mesmo Red. */
export function sampleRed(position: number): NewResident {
  const index = position % SAMPLE_LOOKS;
  const gender: Gender = index % 2 ? 'male' : 'female';
  return {
    name: pick(NAMES, position),
    attributes: attributesOf(position),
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

/**
 * A energia de cada Red inicial: um quarto deles com menos de 25%, um quarto com mais de 75% e a metade no meio, para se
 * verem todos os jeitos. As quantias são exatas; quem fica com cada uma é que é sorteado.
 */
export function sampleEnergies(count: number, random: () => number): number[] {
  const quarter = Math.round(count / 4);
  const energies = Array.from({ length: count }, (_, i) => {
    const [from, to] = i < quarter ? [0, LOW_ENERGY] : i < quarter * 2 ? [HIGH_ENERGY, FULL_ENERGY] : [LOW_ENERGY, HIGH_ENERGY];
    // Longe das divisas, para ninguém aparecer no painel com "25%" ou "75%" e deixar dúvida
    return from + 1 + random() * (to - from - 2);
  });
  // Embaralha: do fim para o começo, cada um troca de lugar com outro sorteado entre os que faltam
  for (let i = count - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1));
    [energies[i], energies[other]] = [energies[other]!, energies[i]!];
  }
  return energies;
}
