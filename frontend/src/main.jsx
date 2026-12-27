import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter as Router } from 'react-router-dom'; // ✅ FIXED
import './index.css';
import App from './pages/App/App';
import { RadioProvider } from './context/RadioContext';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Router>
      <RadioProvider>
        <App />
      </RadioProvider>
    </Router>
  </StrictMode>
);
