import { CLOTHES_LABELS, ONLY_UNIFORM, SLOT_LABELS } from '../../labels.ts';
import { type ClothesId, clothesFor, type Gender, type Slot, WARDROBE, type Worn } from '../../sim/residents/wardrobe.ts';
import { Choice } from './Choice.tsx';
import { Swatches } from './Swatches.tsx';

/** A peça na primeira das cores dela. */
const firstColor = (item: ClothesId): Worn => ({ item, color: WARDROBE[item].colors[0] });
/** O valor da opção de não pôr nada por cima do Uniforme. */
const NOTHING = 'nothing';

/** Escolhe a peça e a cor. Uma roupa nova no guarda-roupa aparece aqui sozinha. Em cima e embaixo, pode não haver nenhuma: fica só o Uniforme. */
export function ClothesChoice({ slot, gender, worn, onChange }: {
  slot: Slot; gender: Gender; worn: Worn | null; onChange: (worn: Worn | null) => void;
}) {
  const options = {
    ...(slot === 'shoes' ? {} : { [NOTHING]: ONLY_UNIFORM }),
    ...Object.fromEntries(clothesFor(slot, gender).map((id) => [id, CLOTHES_LABELS[id]])),
  };
  return (
    <>
      <Choice<ClothesId | typeof NOTHING>
        label={SLOT_LABELS[slot]} options={options} value={worn?.item ?? NOTHING}
        onChange={(item) => onChange(item === NOTHING ? null : firstColor(item))}
      />
      {worn && (
        <Swatches
          label="Cor" colors={WARDROBE[worn.item].colors} value={worn.color}
          onChange={(color) => onChange({ ...worn, color })}
        />
      )}
    </>
  );
}
