// Password Reset Modal Component
// Requirement: 5.c - Admin can reset user passwords
import { useState } from 'react';
import { adminAPI } from '../services/api';
import './PasswordResetModal.css';

const PasswordResetModal = ({ user, onClose, onSuccess }) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  // Password strength checker
  const getPasswordStrength = (password) => {
    if (!password) return { strength: 0, label: '', color: '' };

    let strength = 0;
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;

    if (strength <= 1) return { strength, label: 'Weak', color: '#999999' };
    if (strength <= 3) return { strength, label: 'Medium', color: '#666666' };
    return { strength, label: 'Strong', color: '#333333' };
  };

  const passwordStrength = getPasswordStrength(newPassword);

  // Validate password
  const validatePassword = () => {
    if (!newPassword) {
      setError('Please enter a new password');
      return false;
    }

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long');
      return false;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return false;
    }

    return true;
  };

  // Handle password reset submission
  const handleSubmit = async () => {
    // Validate
    if (!validatePassword()) {
      return;
    }

    // Confirmation prompt
    const confirmMessage = `Are you sure you want to reset the password for ${user.firstName} ${user.lastName}?\n\nThe user will be required to change this password on their next login.`;
    if (!window.confirm(confirmMessage)) {
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await adminAPI.resetPassword(user.id, {
        newPassword: newPassword,
      });

      if (response.data.success) {
        alert(
          `Password reset successful!\n\n` +
          `User: ${user.firstName} ${user.lastName}\n` +
          `Email: ${user.email}\n\n` +
          `The user will be required to change this password on their next login.`
        );
        onSuccess(); // Refresh user list and close modal
      } else {
        setError(response.data.message || 'Failed to reset password');
      }
    } catch (err) {
      console.error('Error resetting password:', err);
      setError(err.response?.data?.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content password-reset-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <h2>Reset User Password</h2>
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
            <span className="label">Role:</span>
            <span className="value">{user.role}</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="modal-body">
          <h3>Set New Password</h3>
          <p className="instruction">
            Enter a new password for this user. The user will be required to change it on their next login.
          </p>

          {/* New Password Input */}
          <div className="form-group">
            <label htmlFor="newPassword">New Password <span className="required">*</span></label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                id="newPassword"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="form-input"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="btn-toggle-password"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            
            {/* Password Strength Indicator */}
            {newPassword && (
              <div className="password-strength">
                <div className="strength-bar-container">
                  <div
                    className="strength-bar"
                    style={{
                      width: `${(passwordStrength.strength / 5) * 100}%`,
                      backgroundColor: passwordStrength.color,
                    }}
                  ></div>
                </div>
                <span className="strength-label" style={{ color: passwordStrength.color }}>
                  {passwordStrength.label}
                </span>
              </div>
            )}
            
            <p className="input-hint">Minimum 6 characters. Use a mix of letters, numbers, and symbols for better security.</p>
          </div>

          {/* Confirm Password Input */}
          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm Password <span className="required">*</span></label>
            <input
              type={showPassword ? 'text' : 'password'}
              id="confirmPassword"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="form-input"
              disabled={loading}
            />
            {confirmPassword && confirmPassword !== newPassword && (
              <p className="input-error">Passwords do not match</p>
            )}
            {confirmPassword && confirmPassword === newPassword && (
              <p className="input-success">Passwords match</p>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="error-message">
              <span className="error-icon">!</span>
              <span>{error}</span>
            </div>
          )}

          {/* Warning Message */}
          <div className="warning-message">
            <span className="warning-icon">!</span>
            <div>
              <strong>Important:</strong>
              <ul>
                <li>The user will be logged out immediately after password reset</li>
                <li>They will be required to change this password on their next login</li>
                <li>Make sure to communicate the new password securely</li>
              </ul>
            </div>
          </div>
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
            disabled={loading || !newPassword || !confirmPassword || newPassword !== confirmPassword}
          >
            {loading ? (
              <>
                <span className="spinner-small"></span>
                Resetting...
              </>
            ) : (
              'Reset Password'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PasswordResetModal;
