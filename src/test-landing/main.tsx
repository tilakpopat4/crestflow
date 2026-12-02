import React from 'react';
import ReactDOM from 'react-dom/client';
import './test-landing.css';
import { TestLandingPage } from './TestLandingPage';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TestLandingPage />
  </React.StrictMode>
);
