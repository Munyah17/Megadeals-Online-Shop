import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import AdminApp from './admin/AdminApp.jsx';
import './styles.css';

const isAdminPortal = window.location.pathname.startsWith('/super-admin');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isAdminPortal ? <AdminApp /> : <BrowserRouter><App /></BrowserRouter>}
  </React.StrictMode>
);
