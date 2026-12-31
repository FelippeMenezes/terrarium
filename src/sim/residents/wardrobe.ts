// O guarda-roupa: que roupas existem, quem pode usar e em que cores.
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
  colors: [string, string, string];
}

const CLOTHES = {
  'tee-basic': { slot: 'top', colors: ['#d94f45', '#3f7fd1', '#f0ede4'] },
  'tee-vneck': { slot: 'top', colors: ['#4fa65a', '#8a5cc2', '#3a3f4a'] },
  'tee-oversized': { slot: 'top', colors: ['#e39a2d', '#4aa8a0', '#d987a8'] },
  'tank-basic': { slot: 'top', colors: ['#f0ede4', '#d94f45', '#3a3f4a'] },
  'tank-racer': { slot: 'top', colors: ['#8a5cc2', '#4aa8a0', '#e39a2d'] },
  'tank-jersey': { slot: 'top', colors: ['#3f7fd1', '#b8333a', '#4fa65a'] },
  pants: { slot: 'bottom', colors: ['#3f5f96', '#41434d', '#a38a68'] },
  shorts: { slot: 'bottom', colors: ['#5d7fb5', '#6e7a4c', '#b9a27e'] },
  sneakers: { slot: 'shoes', only: 'male', colors: ['#c23a35', '#e8e8ec', '#4a3428'] },
  flats: { slot: 'shoes', only: 'female', colors: ['#c23a35', '#2d2a33', '#d9a08a'] },
  'flip-flops': { slot: 'shoes', colors: ['#3f7fd1', '#e39a2d', '#4fa65a'] },
} satisfies Record<string, Clothing>;

export type ClothesId = keyof typeof CLOTHES;
/** O guarda-roupa: cada roupa pelo nome dela. */
export const WARDROBE: Record<ClothesId, Clothing> = CLOTHES;
/** Os nomes de todas as roupas. */
export const CLOTHES_IDS = Object.keys(CLOTHES) as ClothesId[];

/** Uma roupa vestida: qual é e em que cor. */
export interface Worn { item: ClothesId; color: string }
/** O que um Red veste, escolhido ao criá-lo: uma peça em cada lugar. */
export type Outfit = Record<Slot, Worn>;

/** Peças de um lugar do corpo que servem em um gênero. */
export const clothesFor = (slot: Slot, gender: Gender): ClothesId[] =>
  CLOTHES_IDS.filter((id) => WARDROBE[id].slot === slot && (WARDROBE[id].only ?? gender) === gender);

/** Confere se cada peça está no lugar certo do corpo e serve em quem a veste. */
export const isWearable = (outfit: Outfit, gender: Gender): boolean =>
  SLOTS.every((slot) => {
    const worn = outfit[slot];
    return !!worn && clothesFor(slot, gender).includes(worn.item);
  });
