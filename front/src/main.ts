import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Désactiver tous les console.log/info/warn en runtime (laisser uniquement les erreurs)
(() => {
  const noop = () => undefined;
  // Garder une possibilité de réactiver si besoin via window.__enableDebug()
  const original = { log: console.log, info: console.info, warn: console.warn };
  console.log = noop;
  console.info = noop;
  console.warn = noop; // Si on veut garder warn, commenter cette ligne
  (globalThis as any).__enableDebug = () => {
    console.log = original.log;
    console.info = original.info;
    console.warn = original.warn;
    original.log('[Debug] Logs réactivés');
  };
})();

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
