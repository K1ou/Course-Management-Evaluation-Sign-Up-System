// Role Change Modal Component
// Requirement: 5.b - Admin can add/remove TAs (change user roles)
import { useState } from 'react';
import { adminAPI } from '../services/api';
import './RoleChangeModal.css';

const RoleChangeModal = ({ user, onClose, onSuccess }) => {
  const [selectedRole, setSelectedRole] = useState(user.role);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Handle role change submission
  const handleSubmit = async () => {
    // Validation: Check if role actually changed
    if (selectedRole === user.role) {
      setError('Please select a different role to change');
      return;
    }

    // Confirmation prompt
    const confirmMessage = `Are you sure you want to change ${user.firstName} ${user.lastName}'s role from "${user.role}" to "${selectedRole}"?`;
    if (!window.confirm(confirmMessage)) {
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await adminAPI.changeUserRole(user.id, {
        role: selectedRole,
      });

      if (response.data.success) {
        alert(`Successfully changed ${user.firstName} ${user.lastName}'s role to ${selectedRole}`);
        onSuccess(); // Refresh user list and close modal
      } else {
        setError(response.data.message || 'Failed to change user role');
      }
    } catch (err) {
      console.error('Error changing user role:', err);
      setError(err.response?.data?.message || 'Failed to change user role');
    } finally {
      setLoading(false);
    }
  };

  // Get role description
  const getRoleDescription = (role) => {
    switch (role) {
      case 'student':
        return 'Can view and sign up for available slots, view grades';
      case 'teacher':
        return 'Can manage courses, signup sheets, slots, and grade students (TA)';
      case 'admin':
        return 'Can manage users, change roles, reset passwords, and perform all TA functions';
      default:
        return '';
    }
  };

  // Get role label
  const getRoleLabel = (role) => {
    switch (role) {
      case 'student':
        return 'STUDENT';
      case 'teacher':
        return 'TEACHER';
      case 'admin':
        return 'ADMIN';
      default:
        return 'USER';
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content role-change-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>Change User Role</h2>
          <button className="btn-close" onClick={onClose} title="Close">
            &times;
          </button>
        </div>

        {/* User Info */}
        <div className="user-info-card">
          <div className="user-info-row">
            <span className="label">User:</span>
            <span className="value">{user.firstName} {user.lastName}</span>
          </div>
          <div className="user-info-row">
            <span className="label">Email:</span>
            <span className="value">{user.email}</span>
          </div>
          <div className="user-info-row">
            <span className="label">Member ID:</span>
            <span className="value">{user.memberId || 'N/A'}</span>
          </div>
          <div className="user-info-row">
            <span className="label">Current Role:</span>
            <span className="value current-role">
              {getRoleLabel(user.role)}
            </span>
          </div>
        </div>

        {/* Role Selection */}
        <div className="modal-body">
          <h3>Select New Role</h3>
          <p className="instruction">
            Choose the role you want to assign to this user. This will determine their permissions and access level.
          </p>

          <div className="role-options">
            {/* Student Role */}
            <label className={`role-option ${selectedRole === 'student' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="role"
                value="student"
                checked={selectedRole === 'student'}
                onChange={(e) => setSelectedRole(e.target.value)}
              />
              <div className="role-option-content">
                <div className="role-option-header">
                  <span className="role-icon">STUDENT</span>
                </div>
                <p className="role-description">{getRoleDescription('student')}</p>
              </div>
            </label>

            {/* Teacher Role (TA) */}
            <label className={`role-option ${selectedRole === 'teacher' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="role"
                value="teacher"
                checked={selectedRole === 'teacher'}
                onChange={(e) => setSelectedRole(e.target.value)}
              />
              <div className="role-option-content">
                <div className="role-option-header">
                  <span className="role-icon">TEACHER</span>
                </div>
                <p className="role-description">{getRoleDescription('teacher')}</p>
              </div>
            </label>

            {/* Admin Role */}
            <label className={`role-option ${selectedRole === 'admin' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="role"
                value="admin"
                checked={selectedRole === 'admin'}
                onChange={(e) => setSelectedRole(e.target.value)}
              />
              <div className="role-option-content">
                <div className="role-option-header">
                  <span className="role-icon">ADMIN</span>
                </div>
                <p className="role-description">{getRoleDescription('admin')}</p>
              </div>
            </label>
          </div>

          {/* Error Message */}
          {error && (
            <div className="error-message">
              <span className="error-icon">!</span>
              <span>{error}</span>
            </div>
          )}

          {/* Warning for role change */}
          {selectedRole !== user.role && (
            <div className="warning-message">
              <span className="warning-icon">!</span>
              <span>
                <strong>Warning:</strong> Changing this user's role will take effect immediately and modify their access permissions.
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="modal-footer">
          <button
            onClick={onClose}
            className="btn-cancel"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="btn-submit"
            disabled={loading || selectedRole === user.role}
          >
            {loading ? (
              <>
                <span className="spinner-small"></span>
                Changing...
              </>
            ) : (
              'Change Role'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RoleChangeModal;
