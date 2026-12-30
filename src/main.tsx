// Starting point: ask to keep our data safe, then start React.

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { requestPersistentStorage } from './data/db.ts';
import { startUpdates } from './updates.ts';
// The display typeface (headings), bundled so it works offline.
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './styles/index.css';

// Ask the phone not to clean up the app's data automatically.
requestPersistentStorage();

// Install new versions quietly (see updates.js).
startUpdates();

// If a screen crashes, show the error (see index.html) instead of a blank page.
const root = createRoot(document.getElementById('root')!, {
  onUncaughtError: (error) => window.showStartupError?.(error),
});

root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
