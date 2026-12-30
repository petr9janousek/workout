/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

// Settings the build reads from the environment (.env files, or the shell).
interface ImportMetaEnv {
  readonly VITE_RELAY_URL?: string; // the relay (relay/); without it, codes and backups online are off
}

interface Window {
  // Set by index.html before the app loads: shows why the app didn't start.
  showStartupError?: (error: unknown) => void;
  // The visit counter's script (index.html), once it has loaded.
  goatcounter?: { count: (event: { path: string; title: string; event: boolean }) => void };
}
