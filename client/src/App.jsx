import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute, PublicRoute } from './components/ProtectedRoute';

// Auth Pages
import LoginPage from './pages/LoginPage';
import ChangePasswordPage from './pages/ChangePasswordPage';
import Dashboard from './pages/Dashboard';

// Public Pages (Phase 2)
import HomePage from './pages/HomePage';
import SearchPage from './pages/SearchPage';
import SheetDetailsPage from './pages/SheetDetailsPage';

// Student Pages (Phase 3)
import StudentDashboard from './pages/StudentDashboard';

// Student Pages (Phase 4)
import BrowseSlots from './pages/BrowseSlots';

// TA Pages (Phase 3)
import TADashboard from './pages/TADashboard';

// TA Pages (Phase 5 - Grading Mode)
import GradingMode from './pages/GradingMode';

// Admin Pages (Phase 9)
import AdminUsersPage from './pages/AdminUsersPage';

// Placeholder for future pages
const UnauthorizedPage = () => <div style={{padding: '20px'}}><h1>403 - Unauthorized</h1><p>You don't have permission to access this page.</p></div>;
const NotFoundPage = () => <div style={{padding: '20px'}}><h1>404 - Not Found</h1></div>;

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/sheet/:sheetId" element={<SheetDetailsPage />} />
          
          {/* Auth Routes - Redirect if already logged in */}
          <Route
            path="/login"
            element={
              <PublicRoute>
                <LoginPage />
              </PublicRoute>
            }
          />

          {/* Protected Routes - Require Authentication */}
          <Route
            path="/change-password"
            element={
              <ProtectedRoute>
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          {/* Student Routes */}
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute requireRole="student">
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/student/available-slots"
            element={
              <ProtectedRoute requireRole="student">
                <BrowseSlots />
              </ProtectedRoute>
            }
          />

          <Route
            path="/student/browse-slots"
            element={
              <ProtectedRoute requireRole="student">
                <BrowseSlots />
              </ProtectedRoute>
            }
          />

          {/* TA Routes - Teacher or Admin */}
          <Route
            path="/ta/dashboard"
            element={
              <ProtectedRoute requireRole="teacher">
                <TADashboard />
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/ta/courses"
            element={
              <ProtectedRoute requireRole="teacher">
                <TADashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ta/grading"
            element={
              <ProtectedRoute requireRole="teacher">
                <GradingMode />
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute requireRole="admin">
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />

          {/* Error Routes */}
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
