// O guarda-roupa: que roupas existem, quem pode usar e em que cores.
//
// Todo Red veste o Uniforme, vermelho e branco, como uma segunda pele (regra do dono). O que está aqui se usa por cima dele, e ele aparece onde
// a roupa não cobre. A única exceção é a Aninha: ver Look.noUniform.
//
// O corte de cada uma está em game/residents/garments.ts, e o nome para o jogador, em labels.ts. O
// TypeScript recusa uma roupa que exista aqui e falte em um dos dois.

export type Gender = 'female' | 'male';
export type Build = 'athletic' | 'slim' | 'heavy';
export const GENDERS: Gender[] = ['female', 'male'];
export const BUILDS: Build[] = ['athletic', 'slim', 'heavy'];

/** Onde se veste. Um Red usa uma peça em cada lugar. */
export type Slot = 'top' | 'bottom' | 'shoes';
export const SLOTS: Slot[] = ['top', 'bottom', 'shoes'];

/** Uma roupa do guarda-roupa. */
interface Clothing {
  slot: Slot;
  /** Sem isto, serve nos dois. */
  only?: Gender;
  /** Peça de um Red só: serve em quem a veste, mas não é oferecida a mais ninguém. */
  exclusive?: boolean;
  /** Três para as que o jogador escolhe; uma basta para as exclusivas. */
  colors: [string, ...string[]];
}

const CLOTHES = {
  'tee-basic': { slot: 'top', colors: ['#d94f45', '#3f7fd1', '#f0ede4'] },
  'tee-vneck': { slot: 'top', colors: ['#4fa65a', '#8a5cc2', '#3a3f4a'] },
  'tee-oversized': { slot: 'top', colors: ['#e39a2d', '#4aa8a0', '#d987a8'] },
  'tank-basic': { slot: 'top', colors: ['#f0ede4', '#d94f45', '#3a3f4a'] },
  'tank-racer': { slot: 'top', colors: ['#8a5cc2', '#4aa8a0', '#e39a2d'] },
  'tank-jersey': { slot: 'top', colors: ['#3f7fd1', '#b8333a', '#4fa65a'] },
  'puffer-jacket': { slot: 'top', only: 'female', exclusive: true, colors: ['#33343c'] },
  pants: { slot: 'bottom', colors: ['#3f5f96', '#41434d', '#a38a68'] },
  shorts: { slot: 'bottom', colors: ['#5d7fb5', '#6e7a4c', '#b9a27e'] },
  flats: { slot: 'shoes', only: 'female', colors: ['#c23a35', '#2d2a33', '#d9a08a'] },
  sneakers: { slot: 'shoes', colors: ['#c23a35', '#e8e8ec', '#4a3428'] },
  'flip-flops': { slot: 'shoes', colors: ['#3f7fd1', '#e39a2d', '#4fa65a'] },
} satisfies Record<string, Clothing>;

export type ClothesId = keyof typeof CLOTHES;
/** O guarda-roupa: cada roupa pelo nome dela. */
export const WARDROBE: Record<ClothesId, Clothing> = CLOTHES;
/** Os nomes de todas as roupas. */
export const CLOTHES_IDS = Object.keys(CLOTHES) as ClothesId[];

/** Uma roupa vestida: qual é e em que cor. */
export interface Worn { item: ClothesId; color: string }
/** O que um Red veste por cima do Uniforme, escolhido ao criá-lo. Em cima e embaixo, null = nada: só o Uniforme. Calçado, todos usam. */
export interface Outfit { top: Worn | null; bottom: Worn | null; shoes: Worn }

/** Só o Uniforme, com o tênis branco que faz parte dele: é como todo Red chega. */
export const UNIFORM: Outfit = { top: null, bottom: null, shoes: { item: 'sneakers', color: CLOTHES.sneakers.colors[1] } };

/** A peça é deste lugar do corpo e serve neste gênero? */
const fits = (id: ClothesId, slot: Slot, gender: Gender): boolean =>
  WARDROBE[id]?.slot === slot && (WARDROBE[id].only ?? gender) === gender;

/** As peças que se oferecem para um lugar do corpo, em um gênero. As exclusivas ficam de fora. */
export const clothesFor = (slot: Slot, gender: Gender): ClothesId[] =>
  CLOTHES_IDS.filter((id) => fits(id, slot, gender) && !WARDROBE[id].exclusive);

/** Confere se cada peça está no lugar certo do corpo e serve em quem a veste. */
export const isWearable = (outfit: Outfit, gender: Gender): boolean =>
  SLOTS.every((slot) => {
    const worn = outfit[slot];
    // Descalço, não: o Uniforme não cobre os pés
    return worn ? fits(worn.item, slot, gender) : worn === null && slot !== 'shoes';
  });
