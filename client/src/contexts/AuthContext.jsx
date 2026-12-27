import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setAccessToken } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Attempt session restoration on initial mount
  useEffect(() => {
    let isMounted = true;

    const restoreSession = async () => {
      try {
        const response = await api.post('/auth/refresh');
        if (isMounted && response?.data) {
          setAccessToken(response.data.accessToken);
          setUser(response.data.user);
        }
      } catch (err) {
        // No active refresh session, user remains logged out
        if (isMounted) {
          setUser(null);
          setAccessToken(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data?.accessToken) {
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
    }
    return res;
  };

  const register = async (name, email, password, confirmPassword) => {
    const res = await api.post('/auth/register', {
      name,
      email,
      password,
      confirmPassword,
    });
    if (res.data?.accessToken) {
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
    }
    return res;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Proceed with client side cleanup regardless
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  const updateProfile = async (profileData) => {
    const res = await api.patch('/users/me', profileData);
    if (res.data?.user) {
      setUser((prev) => ({ ...prev, ...res.data.user }));
    }
    return res;
  };

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    register,
    logout,
    updateProfile,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
