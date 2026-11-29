import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isAbortError } from './utils/nexusLogic';

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    if (isAbortError(event.reason)) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
