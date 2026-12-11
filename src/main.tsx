import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (
  import.meta.env.PROD &&
  !window.location.hostname.endsWith('.run.app') &&
  'serviceWorker' in navigator
) {
  const registerSw = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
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
