import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/tokens.css';
import './styles/base.css';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import DataGate from './server/DataGate.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <DataGate render={() => <App />} />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
