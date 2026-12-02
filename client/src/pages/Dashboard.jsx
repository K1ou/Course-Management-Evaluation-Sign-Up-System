import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import './Dashboard.css';

function Dashboard() {
  const navigate = useNavigate();
  const { user, logout, isStudent, isTeacher, isAdmin } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>Course Management System</h1>
        <div className="user-info">
          <div className="user-details">
            <div className="user-name">
              {user?.firstName} {user?.lastName}
            </div>
            <div className="user-role">
              {user?.role?.charAt(0).toUpperCase() + user?.role?.slice(1)}
            </div>
          </div>
          <button onClick={handleLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        <div className="dashboard-section">
          <h2>Welcome, {user?.firstName}!</h2>
          
          <div className="info-grid">
            <div className="info-item">
              <div className="info-label">Email</div>
              <div className="info-value">{user?.email}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Member ID</div>
              <div className="info-value">{user?.memberId}</div>
            </div>
            <div className="info-item">
              <div className="info-label">Role</div>
              <div className="info-value">
                {user?.role?.charAt(0).toUpperCase() + user?.role?.slice(1)}
              </div>
            </div>
          </div>
        </div>

        <div className="dashboard-section">
          <h2>Quick Actions</h2>
          <div className="dashboard-links">
            <Link to="/change-password" className="dashboard-link">
              Change Password
            </Link>
            
            {isStudent && (
              <>
                <Link to="/student/dashboard" className="dashboard-link">
                  My Signups
                </Link>
                <Link to="/student/available-slots" className="dashboard-link">
                  Available Slots
                </Link>
              </>
            )}

            {(isTeacher || isAdmin) && (
              <>
                <Link to="/ta/courses" className="dashboard-link">
                  My Courses
                </Link>
                <Link to="/ta/grading" className="dashboard-link">
                  Grading Mode
                </Link>
              </>
            )}

            {isAdmin && (
              <Link to="/admin/users" className="dashboard-link">
                User Management
              </Link>
            )}
          </div>
        </div>

        {isStudent && (
          <div className="dashboard-section">
            <h2>Student Features</h2>
            <p>View your signed-up slots, browse available time slots, and manage your signups.</p>
          </div>
        )}

        {isTeacher && (
          <div className="dashboard-section">
            <h2>Teacher Features</h2>
            <p>Manage courses, create signup sheets, add time slots, and grade student submissions.</p>
          </div>
        )}

        {isAdmin && (
          <div className="dashboard-section">
            <h2>Admin Features</h2>
            <p>Manage users, change roles, and reset passwords.</p>
          </div>
        )}
      </main>
    </div>
  );
}

export default Dashboard;
