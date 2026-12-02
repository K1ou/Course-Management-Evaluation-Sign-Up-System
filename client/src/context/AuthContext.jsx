// Authentication Context - Manages user authentication state
import { useState } from 'react';
import { publicAPI } from '../services/api';
import AuthState from './AuthState';

// Restore the saved session synchronously so the first render already knows who is logged in
const readStoredSession = () => {
  const storedToken = localStorage.getItem('token');
  const storedUser = localStorage.getItem('user');

  if (storedToken && storedUser) {
    return { token: storedToken, user: JSON.parse(storedUser) };
  }
  return { token: null, user: null };
};

export const AuthProvider = ({ children }) => {
  const [session] = useState(readStoredSession);
  const [user, setUser] = useState(session.user);
  const [token, setToken] = useState(session.token);
  const loading = false; // the session is restored synchronously, there is nothing to wait for

  // Login function
  const login = async (email, password) => {
    try {
      console.log('📡 Sending login request to API...');
      const response = await publicAPI.login({ email, password });
      console.log('📡 Raw API response:', response);
      
      // API returns: { success: true, data: { token, user, ... } }
      const { token, user: userData } = response.data.data;
      console.log('Extracted token and user:', { hasToken: !!token, user: userData });

      // Save to state and localStorage
      setToken(token);
      setUser(userData);
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));

      return { success: true, user: userData };
    } catch (error) {
      console.error('Login error:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      return {
        success: false,
        error: error.response?.data?.error || error.response?.data?.message || 'Login failed',
      };
    }
  };

  // Logout function
  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  // Update user after password change
  const updateUser = (updates) => {
    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
  };

  const value = {
    user,
    token,
    loading,
    login,
    logout,
    updateUser,
    isAuthenticated: !!token,
    isStudent: user?.role === 'student',
    isTeacher: user?.role === 'teacher' || user?.role === 'admin',
    isAdmin: user?.role === 'admin',
    requiresPasswordChange: user?.firstLogin === true,
  };

  return <AuthState.Provider value={value}>{children}</AuthState.Provider>;
};
