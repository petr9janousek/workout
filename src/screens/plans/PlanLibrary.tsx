import { useMemo, useState } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import BodyMap from '../../components/charts/BodyMap.tsx';
import ChipGroup from '../../components/ui/ChipGroup.tsx';
import DaysPicker from '../../components/ui/DaysPicker.tsx';
import { HintButton } from '../../components/ui/CardTitle.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { switchTab } from '../../hooks/useRoute.ts';
import { templatesForDays, isRecommended } from '../../model/planTemplates.ts';
import { withExtras } from '../../model/extras.ts';
import { minutesLabel, templateDays } from '../../model/plans.ts';
import { restTarget } from '../../model/settings.ts';
import { guessMuscles } from '../../model/muscles.ts';
import type { PlanTemplate } from '../../model/planTemplates.ts';
import type { Muscles, SettingKey, Settings } from '../../model/types.ts';

// The ready-made plans. Choosing one copies it into your plans (then it's
// yours to change); the others stay here, not in your list.
export default function PlanLibrary({ days }: { days: number | null }) {
  const { settings, actions } = useData();
  const templates = templatesForDays(days, settings.body);
  const extras = settings.planExtras;

  function use(template: PlanTemplate) {
    const plan = actions.newPlanFromTemplate(template, { extras });
    switchTab('plans', plan.id, 'ready'); // replaces the library in the back history
  }

  return (
    <div>
      <BackButton label="Plans" fallback={['plans']} />
      <h1>Ready-made plans</h1>
      <p className="lead">
        Each gives every main muscle about 10 hard sets a week. More days just means shorter sessions. You can change
        everything afterwards.
      </p>

      <DaysPicker from={2} to={6} any value={days} onChange={(n) => switchTab(...['plans', 'library', ...(n ? [String(n)] : [])])} />

      <div className="library-options">
        <OptionRow
          name="planExtras"
          label="Healthy extras"
          options={[{ value: true, label: 'Add' }, { value: false, label: 'No' }]}
          hint="A short finisher each day for core, grip, upper back and balance, the things muscle plans usually skip. About 5 minutes, and you can skip them during a workout."
        />
      </div>

      {templates.map((t) => (
        <TemplateCard key={t.id} template={extras ? withExtras(t) : t} recommended={isRecommended(t, settings.body)} onUse={() => use(t)} />
      ))}
    </div>
  );
}

// One option above the plans, with its "?" (a setting, settings.ts).
function OptionRow<K extends SettingKey>({ name, label, options, hint }: { name: K; label: string; options: { value: Settings[K]; label: string }[]; hint: string }) {
  const { settings, actions } = useData();
  const [help, setHelp] = useState(false);
  return (
    <>
      <div className="for-row">
        <span className="small muted">{label}</span>
        <HintButton open={help} onToggle={() => setHelp(!help)} about={label.toLowerCase()} />
        <ChipGroup label={label} options={options} value={settings[name]} onChange={(v) => actions.setSetting(name, v)} />
      </div>
      {help && <p className="hint-text">{hint}</p>}
    </>
  );
}

// One ready-made plan: what it's for, its days, session length, and the
// muscles it trains in a week.
function TemplateCard({ template, recommended, onUse }: { template: PlanTemplate; recommended: boolean; onUse: () => void }) {
  const { settings } = useData();
  // Weekly sets per muscle, guessed from the exercise names (nothing is created yet).
  const weekly = useMemo(() => {
    const load: Muscles = {};
    for (const [, items] of template.days) {
      for (const [name, sets] of items) {
        for (const [m, w] of Object.entries(guessMuscles(name))) load[m] = (load[m] || 0) + sets * w;
      }
    }
    return load;
  }, [template]);
  const count = template.days.length;

  return (
    <section className="card template-card">
      <div className="template-head">
        <div>
          {recommended && <span className="badge">Recommended for you</span>}
          <h2 className="template-name">{template.name}</h2>
          <span className="muted small">
            {count} days a week · {minutesLabel(templateDays(template), restTarget(settings))}
          </span>
          <span className="muted small block">{template.level}</span>
        </div>
        <div className="template-map">
          <BodyMap sets={weekly} scale="week" compact />
        </div>
      </div>
      <p className="small">{template.about}</p>
      <ol className="template-days">
        {template.days.map(([name, items], i) => (
          <li key={i}>
            <span className="day-chip-num">{i + 1}</span>
            {name}
            <span className="muted small"> · {items.length} exercises</span>
          </li>
        ))}
      </ol>
      <button className="btn btn-primary btn-wide" onClick={onUse}>Use {template.name}</button>
    </section>
  );
}
