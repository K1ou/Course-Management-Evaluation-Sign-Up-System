import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import './ChangePasswordPage.css';

function ChangePasswordPage() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  
  const [formData, setFormData] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const validatePassword = (password) => {
    // Must be at least 8 characters
    if (password.length < 8) {
      return 'Password must be at least 8 characters long';
    }
    // Must contain at least one letter
    if (!/[a-zA-Z]/.test(password)) {
      return 'Password must contain at least one letter';
    }
    // Must contain at least one number
    if (!/[0-9]/.test(password)) {
      return 'Password must contain at least one number';
    }
    return null;
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validate new password
    const validationError = validatePassword(formData.newPassword);
    if (validationError) {
      setError(validationError);
      return;
    }

    // Check if passwords match
    if (formData.newPassword !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      console.log('Sending password change request...');
      console.log('Token in localStorage:', localStorage.getItem('token') ? 'exists' : 'missing');
      
      const response = await authAPI.changePassword({
        currentPassword: formData.oldPassword,  // Backend expects 'currentPassword'
        newPassword: formData.newPassword,
        confirmPassword: formData.confirmPassword
      });

      console.log('Password change response:', response.data);

      // Update user state to remove firstLogin flag
      if (user.firstLogin) {
        updateUser({ firstLogin: false });
      }

      alert('Password changed successfully!');
      navigate('/dashboard');
    } catch (err) {
      console.error('Password change error:', err);
      console.error('Error response:', err.response?.data);
      
      // Extract error message
      let errorMessage = 'Failed to change password';
      if (err.response?.data?.error) {
        errorMessage = err.response.data.error;
      } else if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      }
      
      console.error('🔴 Displaying error message:', errorMessage);
      setError(errorMessage);
      
      // Scroll to top to ensure error message is visible
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="change-password-page">
      <div className="change-password-container">
        <h1>Change Password</h1>
        {user?.firstLogin && (
          <p className="first-login-notice">
            This is your first login. Please change your initial password.
          </p>
        )}
        
        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}
          
          <div className="form-group">
            <label htmlFor="oldPassword">Current Password</label>
            <input
              type="password"
              id="oldPassword"
              name="oldPassword"
              value={formData.oldPassword}
              onChange={handleChange}
              required
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="newPassword">New Password</label>
            <input
              type="password"
              id="newPassword"
              name="newPassword"
              value={formData.newPassword}
              onChange={handleChange}
              required
              disabled={loading}
            />
            <small className="form-hint">
              At least 8 characters, including letters and numbers
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm New Password</label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              disabled={loading}
            />
          </div>

          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? 'Changing...' : 'Change Password'}
          </button>

          {!user?.firstLogin && (
            <button
              type="button"
              className="cancel-btn"
              onClick={() => navigate('/dashboard')}
              disabled={loading}
            >
              Cancel
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

export default ChangePasswordPage;
