import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import AddSchool from './pages/AddSchool';
import ShowSchools from './pages/ShowSchools';
import TeacherDashboard from './pages/TeacherDashboard';
import StudentDashboard from './pages/StudentDashboard';
import AdmissionApplication from './pages/AdmissionApplication';

function AppRoutes() {
  const { isAuthenticated, user } = useAuth();

  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      
      {/* Protected Routes - All require authentication */}
      <Route 
        path="/showSchools" 
        element={
          <ProtectedRoute>
            <ShowSchools />
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/addSchool" 
        element={
          <ProtectedRoute requiredRole="teacher">
            <AddSchool />
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/teacher-dashboard" 
        element={
          <ProtectedRoute requiredRole="teacher">
            <TeacherDashboard />
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/student-dashboard" 
        element={
          <ProtectedRoute requiredRole="student">
            <StudentDashboard />
          </ProtectedRoute>
        } 
      />
      
      <Route 
        path="/admission-application" 
        element={
          <ProtectedRoute requiredRole="student">
            <AdmissionApplication />
          </ProtectedRoute>
        } 
      />
      
      {/* Redirect authenticated users to their dashboard */}
      <Route 
        path="/dashboard" 
        element={
          isAuthenticated ? (
            user?.role === 'teacher' ? (
              <Navigate to="/teacher-dashboard" replace />
            ) : (
              <Navigate to="/student-dashboard" replace />
            )
          ) : (
            <Navigate to="/login" replace />
          )
        } 
      />
      
      {/* Catch all route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;




