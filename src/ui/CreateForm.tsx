import { type FormEvent, useState } from 'react';
import { BUILD_LABELS, GENDER_LABELS, HAIR_STYLE_LABELS, PERSONALITY_LABELS } from '../labels.ts';
import { session, world } from '../session.ts';
import { type Attributes, NO_ATTRIBUTES, pointsLeft } from '../sim/residents/attributes.ts';
import { HAIRS, MAX_NAME_LENGTH, SKINS } from '../sim/residents/newResident.ts';
import { type Build, clothesFor, type DayOutfit, type Gender, type Slot, SLOTS, type Worn } from '../sim/residents/wardrobe.ts';
import type { HairStyle, Personality } from '../sim/types.ts';
import { AttributePoints } from './fields/AttributePoints.tsx';
import { Choice } from './fields/Choice.tsx';
import { ClothesChoice, firstColor } from './fields/ClothesChoice.tsx';
import { Swatches } from './fields/Swatches.tsx';

/** Formulário que cria um Red e já o mostra na tela. */
export function CreateForm() {
  const [name, setName] = useState('');
  const [personality, setPersonality] = useState<Personality>('glutton');
  const [gender, setGender] = useState<Gender>('female');
  const [build, setBuild] = useState<Build>('athletic');
  const [skin, setSkin] = useState(SKINS[0]!);
  const [hair, setHair] = useState(HAIRS[0]!);
  const [hairStyle, setHairStyle] = useState<HairStyle>('short');
  const [outfit, setOutfit] = useState<DayOutfit>({
    top: firstColor('tee-basic'), bottom: firstColor('pants'), shoes: firstColor('flats'),
  });
  const [attributes, setAttributes] = useState<Attributes>(NO_ATTRIBUTES);
  const [full, setFull] = useState(false);

  /** Nem toda roupa serve nos dois gêneros. */
  function changeGender(next: Gender) {
    setGender(next);
    // Troca só o que não serve no outro corpo.
    const fit = (slot: Slot): Worn => {
      const options = clothesFor(slot, next);
      return options.includes(outfit[slot].item) ? outfit[slot] : firstColor(options[0]!);
    };
    setOutfit({ top: fit('top'), bottom: fit('bottom'), shoes: fit('shoes') });
  }

  function submit(event: FormEvent) {
    // Sem isto, o navegador recarregaria a página ao enviar o formulário
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const look = { gender, build, skin, hair, hairStyle, outfit };
    const resident = world.add({ name: trimmed, personality, attributes, look });
    setFull(!resident);
    if (!resident) return;
    session.selectedId = resident.id;
    session.cameraRequest = { follow: resident.id };
    setName('');
    setAttributes(NO_ATTRIBUTES);
  }

  return (
    <form onSubmit={submit}>
      <h2>Encolher alguém</h2>
      <label>
        Nome
        <input value={name} maxLength={MAX_NAME_LENGTH} required onChange={(e) => setName(e.target.value)} />
      </label>
      <Choice label="Personalidade" options={PERSONALITY_LABELS} value={personality} onChange={setPersonality} />
      <Choice label="Gênero" options={GENDER_LABELS} value={gender} onChange={changeGender} />
      <Choice label="Corpo" options={BUILD_LABELS} value={build} onChange={setBuild} />
      <Swatches label="Pele" colors={SKINS} value={skin} onChange={setSkin} />
      <Choice label="Corte de cabelo" options={HAIR_STYLE_LABELS} value={hairStyle} onChange={setHairStyle} />
      <Swatches label="Cor do cabelo" colors={HAIRS} value={hair} onChange={setHair} />
      {SLOTS.map((slot) => (
        <ClothesChoice
          key={slot} slot={slot} gender={gender} worn={outfit[slot]}
          onChange={(worn) => setOutfit({ ...outfit, [slot]: worn })}
        />
      ))}
      <AttributePoints value={attributes} onChange={setAttributes} />
      <button className="primary" disabled={pointsLeft(attributes) > 0}>Colocar no aquário</button>
      {full && <p role="alert">O aquário está cheio.</p>}
    </form>
  );
}
