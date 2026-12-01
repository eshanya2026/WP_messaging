import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { mockUsers } from '../data/mockData';

interface AuthContextType {
  currentUser: User;
  isAuthenticated: boolean;
  login: (email: string, password?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  setCurrentUser: (user: User) => void;
  switchRole: (role: UserRole) => void;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUserState] = useState<User>(() => {
    const saved = localStorage.getItem('aph_auth_user') || localStorage.getItem('ewccms_auth_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // fallback to default
      }
    }
    return mockUsers[0]; // Default to Super Admin
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    const val = localStorage.getItem('aph_logged_in') ?? localStorage.getItem('ewccms_logged_in');
    return val === 'true';
  });

  const setCurrentUser = (user: User) => {
    setCurrentUserState(user);
    localStorage.setItem('aph_auth_user', JSON.stringify(user));
  };

  const login = async (
    email: string,
    password?: string
  ): Promise<{ success: boolean; message?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      return {
        success: false,
        message: 'Please provide a valid official hospital email address.',
      };
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.token && json.user) {
        localStorage.setItem('token', json.token);
        const loggedUser: User = {
          id: json.user.id,
          name: json.user.name,
          email: json.user.email,
          role: json.user.role as UserRole,
          active: true,
          lastLogin: new Date().toISOString().replace('T', ' ').slice(0, 19),
        };
        setCurrentUser(loggedUser);
        setIsAuthenticated(true);
        localStorage.setItem('aph_logged_in', 'true');
        return { success: true };
      }
      return {
        success: false,
        message: json.message || 'Authentication failed.',
      };
    } catch {
      return {
        success: false,
        message: 'Unable to reach authentication service.',
      };
    }
  };

  const logout = () => {
    setIsAuthenticated(false);
    localStorage.setItem('aph_logged_in', 'false');
    localStorage.removeItem('aph_auth_user');
    localStorage.removeItem('token');
  };

  const switchRole = (role: UserRole) => {
    const userForRole = mockUsers.find((u) => u.role === role) || {
      ...mockUsers[0],
      role,
      name: `${role} User`,
    };
    setCurrentUser(userForRole);
  };

  const hasPermission = (permission: string): boolean => {
    const role = currentUser.role;
    if (role === 'Super Admin') return true;

    switch (permission) {
      case 'manage_users':
      case 'manage_wati':
      case 'view_audit':
      case 'access_admin':
      case 'manage_consent':
        return false;
      case 'approve_campaign':
        return role === 'MS' || role === 'MD';
      case 'create_campaign':
      case 'edit_campaign':
        return role === 'HR' || role === 'MS' || role === 'MD';
      case 'manage_employees':
      case 'import_employees':
      case 'manage_categories':
      case 'manage_departments':
        return role === 'HR' || role === 'MD';
      case 'retry_failures':
      case 'view_reports':
      case 'view_history':
        return true;
      default:
        return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated,
        login,
        logout,
        setCurrentUser,
        switchRole,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
