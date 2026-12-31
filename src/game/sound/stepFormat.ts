// Os arquivos dos passos: um por calçado, com várias pisadas, uma atrás da outra, em pedaços do mesmo tamanho. A
// ferramenta que os gera (tools/bake/bake-sounds.mjs) e o jogo leem estes números.

import { CLOTHES_IDS, type ClothesId, WARDROBE } from '../../sim/residents/wardrobe.ts';

/** Todos os calçados. Um calçado novo precisa de uma gravação em tools/bake/recordings, com o nome dele. */
export const SHOES: ClothesId[] = CLOTHES_IDS.filter((id) => WARDROBE[id].slot === 'shoes');
export const stepFile = (shoe: ClothesId): string => `sounds/steps-${shoe}.wav`;
/** Quantas pisadas diferentes. Com uma só, repetida, o ouvido percebe logo a "metralhadora". */
export const STEP_VARIANTS = 8;
/** Duração de cada pedaço, em segundos: a pisada e o resto dela sumindo. */
export const STEP_SLOT = 0.3;
