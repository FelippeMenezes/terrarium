import { CLOTHES_LABELS, SLOT_LABELS } from '../../labels.ts';
import { type ClothesId, clothesFor, type Gender, type Slot, WARDROBE, type Worn } from '../../sim/residents/wardrobe.ts';
import { Choice } from './Choice.tsx';
import { Swatches } from './Swatches.tsx';

/** A peça na primeira das três cores dela. */
export const firstColor = (item: ClothesId): Worn => ({ item, color: WARDROBE[item].colors[0] });

/** Escolhe a peça e a cor. Uma roupa nova no guarda-roupa aparece aqui sozinha. */
export function ClothesChoice({ slot, gender, worn, onChange }: {
  slot: Slot; gender: Gender; worn: Worn; onChange: (worn: Worn) => void;
}) {
  const options = Object.fromEntries(clothesFor(slot, gender).map((id) => [id, CLOTHES_LABELS[id]]));
  return (
    <>
      <Choice<ClothesId>
        label={SLOT_LABELS[slot]} options={options} value={worn.item}
        onChange={(item) => onChange(firstColor(item))}
      />
      <Swatches
        label="Cor" colors={WARDROBE[worn.item].colors} value={worn.color}
        onChange={(color) => onChange({ ...worn, color })}
      />
    </>
  );
}
