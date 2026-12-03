import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

const root = document.getElementById('root');
if (root === null) {
  throw new Error('elemento #root ausente no index.html');
}

createRoot(root).render(
  <StrictMode>
    <App
      baseUrl={import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'}
      ownerId={import.meta.env.VITE_OWNER_ID ?? 'rm368677'}
    />
  </StrictMode>,
);
