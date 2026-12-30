// CSS custom properties in style={{ '--person': colour }} (the CSS reads them).
import 'react';

declare module 'react' {
  interface CSSProperties {
    [property: `--${string}`]: string | number | undefined;
  }
}
