import React, { createContext, useContext, useState, useEffect } from "react";
import { api, setAccessToken } from "./axios";

const AuthContext = createContext(undefined);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [accessTokenState, setAccessTokenState] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = async (token) => {
    setAccessToken(token);
    setAccessTokenState(token);

    try {
      const response = await api.get("/api/users/me");

      setUser(response.data);
      localStorage.setItem("user", JSON.stringify(response.data));

      return response.data;
    } catch (error) {
      logout();
      throw error;
    }
  };

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const storedUser = localStorage.getItem("user");

        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch (error) {
        console.error("Failed to restore user session", error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = async (username, password) => {
    const response = await api.post("/api/auth/login", {
      username,
      password,
    });

    const { accessToken, refreshToken } = response.data;

    setAccessToken(accessToken);
    setAccessTokenState(accessToken);

    localStorage.setItem("refreshToken", refreshToken);

    const userProfile = await fetchProfile(accessToken);

    return userProfile;
  };

  const logout = () => {
    setAccessToken(null);
    setAccessTokenState(null);
    setUser(null);

    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken: accessTokenState,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
};