/** Escolha de uma cor: um botão redondo para cada. */
export function Swatches(props: {
  label: string; colors: string[]; value: string; onChange: (color: string) => void;
}) {
  return (
    <fieldset>
      <legend>{props.label}</legend>
      {props.colors.map((color, index) => (
        <button
          key={color}
          type="button"
          className="swatch"
          style={{ background: color }}
          aria-label={`${props.label} ${index + 1}`}
          aria-pressed={color === props.value}
          onClick={() => props.onChange(color)}
        />
      ))}
    </fieldset>
  );
}
