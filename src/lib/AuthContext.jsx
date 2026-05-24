import React, { createContext, useContext } from "react";

const AuthContext = createContext();

const localUser = {
  id: "local-open-source-user",
  role: "admin",
  name: "Local User",
};

export const AuthProvider = ({ children }) => {
  const checkUserAuth = async () => localUser;
  const checkAppState = async () => ({
    id: "nginxguard-open-source",
    public_settings: "local_without_login",
  });

  return (
    <AuthContext.Provider
      value={{
        user: localUser,
        isAuthenticated: true,
        isLoadingAuth: false,
        isLoadingPublicSettings: false,
        authError: null,
        appPublicSettings: {
          id: "nginxguard-open-source",
          public_settings: "local_without_login",
        },
        authChecked: true,
        logout: () => {},
        navigateToLogin: () => {},
        checkUserAuth,
        checkAppState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
