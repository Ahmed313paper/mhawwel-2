import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (
  import.meta.env.PROD &&
  !window.location.hostname.endsWith('.run.app') &&
  'serviceWorker' in navigator
) {
  let reloading = false;
  let hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  const registerSw = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        reg.update().catch(() => undefined);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            reg.update().catch(() => undefined);
          }
        });
      })
      .catch(() => {
        // Ignore SW registration failure in restricted environments
      });
  };
  if (document.readyState === 'complete') {
    registerSw();
  } else {
    window.addEventListener('load', registerSw);
  }
}

createRoot(document.getElementById('root')!).render(<App />);
