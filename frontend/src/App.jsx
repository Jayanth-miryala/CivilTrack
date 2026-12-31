import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';

// Components
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CitizenDashboard from './pages/CitizenDashboard';
import SubmitComplaintPage from './pages/SubmitComplaintPage';
import MyComplaintsPage from './pages/MyComplaintsPage';
import ComplaintDetailPage from './pages/ComplaintDetailPage';
import OfficerDashboard from './pages/OfficerDashboard';
import OfficerComplaintPage from './pages/OfficerComplaintPage';
import SupervisorDashboard from './pages/SupervisorDashboard';
import DuplicateReviewPage from './pages/DuplicateReviewPage';
import OverdueComplaintsPage from './pages/OverdueComplaintsPage';
import AdminDashboard from './pages/AdminDashboard';
import AdminManagementPage from './pages/AdminManagementPage';
import NotFoundPage from './pages/NotFoundPage';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Navbar />
        <main className="main-content">
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/complaints/:idOrTracking" element={<ComplaintDetailPage />} />

            {/* Citizen Portal Routes */}
            <Route 
              path="/citizen/dashboard" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <CitizenDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/complaints/new" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <SubmitComplaintPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/citizen/complaints" 
              element={
                <ProtectedRoute allowedRoles={['citizen']}>
                  <MyComplaintsPage />
                </ProtectedRoute>
              } 
            />

            {/* Department Officer Portal Routes */}
            <Route 
              path="/officer/dashboard" 
              element={
                <ProtectedRoute allowedRoles={['officer']}>
                  <OfficerDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/officer/complaints" 
              element={
                <ProtectedRoute allowedRoles={['officer']}>
                  <OfficerDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/officer/complaints/:id" 
              element={
                <ProtectedRoute allowedRoles={['officer']}>
                  <OfficerComplaintPage />
                </ProtectedRoute>
              } 
            />

            {/* Supervisor Portal Routes */}
            <Route 
              path="/supervisor/dashboard" 
              element={
                <ProtectedRoute allowedRoles={['supervisor', 'admin']}>
                  <SupervisorDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/supervisor/complaints" 
              element={
                <ProtectedRoute allowedRoles={['supervisor', 'admin']}>
                  <MyComplaintsPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/supervisor/duplicates" 
              element={
                <ProtectedRoute allowedRoles={['supervisor', 'admin']}>
                  <DuplicateReviewPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/supervisor/overdue" 
              element={
                <ProtectedRoute allowedRoles={['supervisor', 'admin']}>
                  <OverdueComplaintsPage />
                </ProtectedRoute>
              } 
            />

            {/* Administrator Portal Routes */}
            <Route 
              path="/admin/dashboard" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/admin/manage" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminManagementPage />
                </ProtectedRoute>
              } 
            />

            {/* 404 Catch All */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <Footer />
      </Router>
    </AuthProvider>
  );
}

export default App;
