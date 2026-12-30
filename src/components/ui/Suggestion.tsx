// The coloured hint box: "▲ One more rep on every set" + why underneath.
// suggestion: { kind, title, text } from model/progression.ts
// title: replaces the suggestion's own title (e.g. "Next time: 60 kg × 9 …")
// children: optional extra content (e.g. a button) on the right.

import type { ReactNode } from 'react';
import type { Suggestion as Hint, SuggestionKind } from '../../model/types.ts';

export const SUGGESTION_ICONS: Partial<Record<SuggestionKind, string>> = { up: '▲', reps: '▲', confirm: '↻', hold: '=', down: '▼' };

export default function Suggestion({
  suggestion,
  title = suggestion.title,
  children,
}: {
  suggestion: Pick<Hint, 'kind' | 'title' | 'text'>;
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`suggestion ${suggestion.kind}`}>
      <span className="suggestion-icon" aria-hidden="true">{SUGGESTION_ICONS[suggestion.kind]}</span>
      <span className="suggestion-text">
        {title && (
          <>
            <strong>{title}</strong>
            <br />
          </>
        )}
        {suggestion.text}
      </span>
      {children}
    </div>
  );
}
