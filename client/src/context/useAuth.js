// Hook to read the authentication context
import { useContext } from 'react';
import AuthState from './AuthState';

export const useAuth = () => {
  const context = useContext(AuthState);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default useAuth;
