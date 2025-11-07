import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider } from './auth';
import ProtectedRoute from './ProtectedRoute';
import MainLayout from './layouts/MainLayout';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ItemsManagement from './pages/ItemsManagement';
import IncomingTransaction from './pages/Incoming';
import OutgoingTransaction from './pages/Outgoing';
import UsersManagement from './pages/Users';
import MySettings from './pages/Setting';
import ActivityLog from './pages/ActivityLog';
import ForgetPassword from './pages/ForgetPassword';

import '../css/app.css';

function App() {
    return (
        <AuthProvider>
        <BrowserRouter>
            <Routes>
                {/* Default route ke login */}
                <Route path="/" element={<Navigate to="/login" replace />} />

                {/* Halaman tanpa protected */}
                <Route path="/login" element={<Login />} />
                <Route path="/forget-password" element={<ForgetPassword />} />

                {/* Protected area: MainLayout including Sidebar + Footer */}
                <Route element={<ProtectedRoute />}>
                    <Route element={<MainLayout />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/items" element={<ItemsManagement />} />
                        <Route path="/transactions/incoming" element={<IncomingTransaction />} />
                        <Route path="/transactions/outgoing" element={<OutgoingTransaction />} />
                        <Route path="/users" element={<UsersManagement />} />
                        <Route path="/settings" element={<MySettings />} />
                        <Route path="/activity-log" element={<ActivityLog />} />
                        {/* add more protected routes here */}
                    </Route>
                </Route>

                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        </BrowserRouter>
        </AuthProvider>
    );
}

createRoot(document.getElementById('app')).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
