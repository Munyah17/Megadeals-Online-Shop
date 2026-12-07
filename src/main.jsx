import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import AdminApp from './admin/AdminApp.jsx';
import DemoPortal from './demo/DemoPortal.jsx';
import { supabaseConfigured } from './lib/supabase';
import './styles.css';

const path = window.location.pathname;
const isAdminPortal = path.startsWith('/super-admin');
const isDemoPortal = path === '/demo-login' || path.startsWith('/portal/') || (isAdminPortal && !supabaseConfigured);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isAdminPortal && supabaseConfigured ? <AdminApp /> : isDemoPortal ? <DemoPortal /> : <BrowserRouter><App /></BrowserRouter>}
  </React.StrictMode>
);
