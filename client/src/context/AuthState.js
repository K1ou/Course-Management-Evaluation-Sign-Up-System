// Authentication context object (kept separate from the provider component so that
// AuthContext.jsx only exports a component, which Fast Refresh requires)
import { createContext } from 'react';

const AuthState = createContext(null);

export default AuthState;
