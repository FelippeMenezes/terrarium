// O catálogo de armas dos Reds (pedido do dono): arco e flecha, armas de verdade e futuristas. Por enquanto só aparecem na fábrica, mas vão
// ser usadas em outras situações. Por isso o tamanho já nasce na medida das mãos e dos braços deles, e não no de cada enfeite.
//
// Aqui ficam os números que a regra e as animações vão precisar; a forma de cada uma está em game/residents/weaponShapes.ts. O que cada
// arma faz (dano, alcance, raridade) o dono ainda vai definir.
//
// Régua: centímetros de verdade, com um Red de 10 cm. A origem é o meio da mão que segura a arma; x = para a frente, y = para cima.

export type WeaponId = 'bow' | 'pegRifle' | 'shotgun' | 'pistol' | 'laserPistol' | 'plasmaRifle';
/** `classic`: arco e flecha; `real`: cópia de uma arma de verdade; `future`: inventada. */
export type WeaponKind = 'classic' | 'real' | 'future';

export interface Weapon {
  kind: WeaponKind;
  /** Comprimento total; no arco, a altura. */
  length: number;
  /** Onde vai a outra mão, a no máximo uns 1,6 cm: com o braço curto de um Red, mais longe ele não alcança (há um teste). null: usa-se com uma só. No arco, é onde se puxa a corda. */
  support: readonly [x: number, y: number] | null;
  /** De onde sai o tiro, ou a flecha. */
  muzzle: readonly [x: number, y: number];
}

export const WEAPONS: Record<WeaponId, Weapon> = {
  bow: { kind: 'classic', length: 7.3, support: [-1.05, 0], muzzle: [0.3, 0] },
  pegRifle: { kind: 'real', length: 7.5, support: [1.6, 0.35], muzzle: [5, 1.09] },
  shotgun: { kind: 'real', length: 6.9, support: [1.65, 0.2], muzzle: [4.57, 0.6] },
  pistol: { kind: 'real', length: 2.1, support: null, muzzle: [1.6, 0.62] },
  laserPistol: { kind: 'future', length: 2.6, support: null, muzzle: [1.85, 0.55] },
  plasmaRifle: { kind: 'future', length: 7.2, support: [1.55, -0.05], muzzle: [4.6, 0.5] },
};
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
/** A flecha do arco: um palito de dente cortado. A origem é o encaixe da corda. */
export const ARROW_LENGTH = 4.95;
/** A maior grossura que a mão de um Red fecha. */
export const GRIP_LIMIT = 0.7;
