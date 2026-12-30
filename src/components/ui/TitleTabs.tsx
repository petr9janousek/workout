// A tab's title as the switch between its pages (PLANS | EXERCISES): the
// width split in halves, the page on screen in white and underlined in
// orange, the others grey. Swiping the pages (SwipePages) moves it too.
// tabs: [{ value, label, count? }] (count: an orange number, e.g. tips).
export default function TitleTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className = '',
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  const current = tabs.find((t) => t.value === value) || tabs[0];
  return (
    <>
      <h1 className="visually-hidden">{current.label}</h1>
      <nav className={`title-tabs ${className}`} aria-label={label} style={{ '--tabs': tabs.length }}>
        {tabs.map((t) => (
          <button key={t.value} data-value={t.value} aria-current={t.value === current.value ? 'page' : undefined} onClick={() => onChange(t.value)}>
            {t.label}
            {(t.count ?? 0) > 0 && <span className="count-pill">{t.count}</span>}
          </button>
        ))}
      </nav>
    </>
  );
}
