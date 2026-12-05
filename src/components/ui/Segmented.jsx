import Icon from './Icon.jsx';

// A switch between two or three views of one page, the chosen one lit.
//   <Segmented label="Show or scan" value={mode} onChange={setMode}
//     options={[{ value: 'code', label: 'My code', icon: 'qr' }, { value: 'scan', label: 'Scan theirs', icon: 'scan' }]} />
export default function Segmented({ label, options, value, onChange, className = '' }) {
  return (
    <div className={`segmented ${className}`.trim()} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} data-value={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.icon && <Icon name={o.icon} size={18} />} {o.label}
        </button>
      ))}
    </div>
  );
}
