// A row of pill buttons where one is selected (like radio buttons).
//   <ChipGroup options={[{ value: 'female', label: 'Woman' }, …]} value={body} onChange={setBody} />
// options may also be plain values: [2, 3, 4]
// small: smaller pills that fit on one line (e.g. a chart's switch)
type Option<T> = { value: T; label: string };

export default function ChipGroup<T>({
  options,
  value,
  onChange,
  label,
  small = false,
}: {
  options: (Option<T> | T)[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  small?: boolean;
}) {
  const items = options.map((o): Option<T> => (o !== null && typeof o === 'object' ? (o as Option<T>) : { value: o as T, label: String(o) }));
  return (
    <div className={small ? 'chips small' : 'chips'} role="radiogroup" aria-label={label}>
      {items.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'chip active' : 'chip'}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
