/** Lista de opções. `options` liga cada valor do código ao nome que o jogador lê. */
export function Choice<T extends string>(props: {
  label: string; options: Partial<Record<T, string>>; value: T; onChange: (value: T) => void;
}) {
  return (
    <label>
      {props.label}
      <select value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
        {Object.entries<string | undefined>(props.options).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  );
}
