import Icon from './Icon.jsx';
import CardTitle from './CardTitle.jsx';
import { useRemembered } from '../../hooks/useRemembered.js';
import { useSessionState } from '../../hooks/useSessionState.js';

// A card that folds open and shut by tapping its title (like the muscle
// map). Open or shut is remembered on this phone, separately for each `id`;
// with `private`, only until the app is closed (it opens shut).
// What's inside is only made (and loaded) while it's open.
//   <FoldCard id="all" title="All workouts" count={48}>…</FoldCard>
export default function FoldCard({ id, title, count, hint, defaultOpen = false, private: forget = false, children }) {
  const remembered = useRemembered(`fold.${id}.open`, defaultOpen);
  const thisVisit = useSessionState(`fold.${id}.open`, defaultOpen);
  const [open, setOpen] = forget ? thisVisit : remembered;

  return (
    <section className="card fold-card" data-fold={id}>
      <CardTitle
        title={title}
        hint={hint}
        onTitleClick={() => setOpen(!open)}
        expanded={open}
        after={
          <span className="fold-after">
            {count != null && <span className="fold-count">{count}</span>}
            <span className={open ? 'chevron open' : 'chevron'}>
              <Icon name="chevron" size={18} />
            </span>
          </span>
        }
      />
      {open && <div className="fold-body">{children}</div>}
    </section>
  );
}
