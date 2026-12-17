import React from 'react';
import { createRoot } from 'react-dom/client';
import { NavProvider } from '@instinct/files';
import { App } from './App';
import './style.css';

createRoot(document.getElementById('root')!).render(
    <NavProvider>
        <App />
    </NavProvider>,
);
