import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ShowcaseScreen } from '@universal-ds/app';
import './style.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(
  <StrictMode>
    <ShowcaseScreen host="Extension" />
  </StrictMode>,
);
