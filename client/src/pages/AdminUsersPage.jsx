// Admin Users Management Page
// Requirement: 5.b - Admin can add/remove TAs (change user roles)
// Requirement: 5.c - Admin can reset user passwords
import { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import RoleChangeModal from '../components/RoleChangeModal';
import PasswordResetModal from '../components/PasswordResetModal';
import './AdminUsersPage.css';

const AdminUsersPage = () => {
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  
  // Modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  
  // Statistics
  const [stats, setStats] = useState({
    total: 0,
    admins: 0,
    teachers: 0,
    students: 0,
  });

  // Fetch all users on component mount
  useEffect(() => {
    fetchUsers();
  }, []);

  // Filter users when search or filter changes
  useEffect(() => {
    filterUsers();
  }, [searchTerm, roleFilter, users]);

  // Fetch users from backend
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await adminAPI.getUsers();
      
      if (response.data.success) {
        const usersData = response.data.data || [];
        setUsers(usersData);
        calculateStats(usersData);
      } else {
        setError(response.data.message || 'Failed to fetch users');
      }
    } catch (err) {
      console.error('Error fetching users:', err);
      setError(err.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  // Calculate user statistics
  const calculateStats = (usersData) => {
    const stats = {
      total: usersData.length,
      admins: usersData.filter(u => u.role === 'admin').length,
      teachers: usersData.filter(u => u.role === 'teacher').length,
      students: usersData.filter(u => u.role === 'student').length,
    };
    setStats(stats);
  };

  // Filter users based on search term and role filter
  const filterUsers = () => {
    let filtered = [...users];

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(user => 
        user.email?.toLowerCase().includes(term) ||
        user.firstName?.toLowerCase().includes(term) ||
        user.lastName?.toLowerCase().includes(term) ||
        user.memberId?.toLowerCase().includes(term)
      );
    }

    // Apply role filter
    if (roleFilter !== 'all') {
      filtered = filtered.filter(user => user.role === roleFilter);
    }

    setFilteredUsers(filtered);
  };

  // Handle role change button click
  const handleChangeRole = (user) => {
    setSelectedUser(user);
    setRoleModalOpen(true);
  };

  // Handle password reset button click
  const handleResetPassword = (user) => {
    setSelectedUser(user);
    setPasswordModalOpen(true);
  };

  // Handle successful role change
  const handleRoleChangeSuccess = () => {
    setRoleModalOpen(false);
    setSelectedUser(null);
    fetchUsers(); // Refresh user list
  };

  // Handle successful password reset
  const handlePasswordResetSuccess = () => {
    setPasswordModalOpen(false);
    setSelectedUser(null);
    fetchUsers(); // Refresh user list
  };

  // Get role badge color
  const getRoleBadgeClass = (role) => {
    switch (role) {
      case 'admin':
        return 'role-badge-admin';
      case 'teacher':
        return 'role-badge-teacher';
      case 'student':
        return 'role-badge-student';
      default:
        return 'role-badge-default';
    }
  };

  // Render loading state
  if (loading) {
    return (
      <div className="admin-users-page">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading users...</p>
        </div>
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div className="admin-users-page">
        <div className="error-container">
          <h2>Error</h2>
          <p>{error}</p>
          <button onClick={fetchUsers} className="btn-retry">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-users-page">
      {/* Header */}
      <div className="page-header">
        <h1>User Management</h1>
        <p className="page-subtitle">Manage user roles and permissions</p>
      </div>

      {/* Statistics Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">Total</div>
          <div className="stat-content">
            <h3>{stats.total}</h3>
            <p>Total Users</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">Admin</div>
          <div className="stat-content">
            <h3>{stats.admins}</h3>
            <p>Administrators</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">Teacher</div>
          <div className="stat-content">
            <h3>{stats.teachers}</h3>
            <p>Teachers (TAs)</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">Student</div>
          <div className="stat-content">
            <h3>{stats.students}</h3>
            <p>Students</p>
          </div>
        </div>
      </div>

      {/* Search and Filter Bar */}
      <div className="filter-bar">
        <div className="search-box">
          <input
            type="text"
            placeholder="Search by email, name, or member ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="role-filter">
          <label htmlFor="role-filter">Filter by Role:</label>
          <select
            id="role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Roles</option>
            <option value="admin">Administrators</option>
            <option value="teacher">Teachers (TAs)</option>
            <option value="student">Students</option>
          </select>
        </div>
        <button onClick={fetchUsers} className="btn-refresh" title="Refresh user list">
          Refresh
        </button>
      </div>

      {/* Results Count */}
      <div className="results-info">
        <p>Showing <strong>{filteredUsers.length}</strong> of <strong>{users.length}</strong> users</p>
      </div>

      {/* Users Table */}
      {filteredUsers.length === 0 ? (
        <div className="no-results">
          <p>No users found matching your criteria.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="users-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Name</th>
                <th>Member ID</th>
                <th>Role</th>
                <th>First Login</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td className="email-cell">{user.email}</td>
                  <td className="name-cell">
                    {user.firstName} {user.lastName}
                  </td>
                  <td className="memberid-cell">{user.memberId || '-'}</td>
                  <td className="role-cell">
                    <span className={`role-badge ${getRoleBadgeClass(user.role)}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="firstlogin-cell">
                    {user.firstLogin ? (
                      <span className="badge-warning">Yes</span>
                    ) : (
                      <span className="badge-success">No</span>
                    )}
                  </td>
                  <td className="actions-cell">
                    <button
                      onClick={() => handleChangeRole(user)}
                      className="btn-action btn-role"
                      title="Change user role"
                    >
                      Change Role
                    </button>
                    <button
                      onClick={() => handleResetPassword(user)}
                      className="btn-action btn-password"
                      title="Reset user password"
                    >
                      Reset Password
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Role Change Modal */}
      {roleModalOpen && selectedUser && (
        <RoleChangeModal
          user={selectedUser}
          onClose={() => {
            setRoleModalOpen(false);
            setSelectedUser(null);
          }}
          onSuccess={handleRoleChangeSuccess}
        />
      )}

      {/* Password Reset Modal */}
      {passwordModalOpen && selectedUser && (
        <PasswordResetModal
          user={selectedUser}
          onClose={() => {
            setPasswordModalOpen(false);
            setSelectedUser(null);
          }}
          onSuccess={handlePasswordResetSuccess}
        />
      )}
    </div>
  );
};

export default AdminUsersPage;
