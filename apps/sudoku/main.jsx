import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
// Fonts ship with the app, so it looks the same offline and never calls Google.
import '@fontsource/work-sans/latin-500.css';
import '@fontsource/work-sans/latin-700.css';
import '@fontsource/work-sans/latin-800.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '../../src/index.css';
import SudokuApp from './SudokuApp.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <SudokuApp />
    </BrowserRouter>
  </React.StrictMode>,
);
