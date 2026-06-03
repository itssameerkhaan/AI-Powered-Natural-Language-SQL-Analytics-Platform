import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Button, Dialog, DialogActions, DialogContent, Typography } from "@mui/material";
import { logoutUser } from "../api/authApi";
import {
  clearAuthStorage,
  getJwtExpiryMs,
  isAccessTokenExpired,
  logoutExpiredSession,
  redirectToLogin,
  resetSessionExpiredNotice,
  SESSION_EXPIRED_EVENT,
} from "../utils/authSession";

interface User {
  username: string;
  role: "ADMIN" | "USER";
}

interface AuthContextType {
  user: User | null;
  login: (username: string, role?: User["role"]) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(
    JSON.parse(localStorage.getItem("user") || "null")
  );
  const [sessionExpiredOpen, setSessionExpiredOpen] = useState(false);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      setSessionExpiredOpen(true);
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);

    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    };
  }, []);

  useEffect(() => {
    const accessToken = localStorage.getItem("access");

    if (!accessToken) {
      return;
    }

    if (isAccessTokenExpired()) {
      setUser(null);
      logoutExpiredSession();
      return;
    }

    const expiryMs = getJwtExpiryMs(accessToken);

    if (!expiryMs) {
      return;
    }

    const logoutTimer = window.setTimeout(() => {
      setUser(null);
      logoutExpiredSession();
    }, expiryMs - Date.now());

    return () => window.clearTimeout(logoutTimer);
  }, [user]);

  const login = (username: string, role: User["role"] = "USER") => {
    const fakeUser: User = {
      username,
      role,
    };

    resetSessionExpiredNotice();
    localStorage.setItem("user", JSON.stringify(fakeUser));
    setUser(fakeUser);
  };

  const logout = () => {
    const refreshToken = localStorage.getItem("refresh");
    const accessToken = localStorage.getItem("access");

    return logoutUser(refreshToken, accessToken)
      .catch(() => {
        // Clear client state even if the server token is already invalid.
      })
      .finally(() => {
        clearAuthStorage();
        setUser(null);
      });
  };

  const handleSessionExpiredOk = () => {
    setSessionExpiredOpen(false);
    redirectToLogin();
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
      <Dialog
        open={sessionExpiredOpen}
        onClose={handleSessionExpiredOk}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2,
            p: 1,
            textAlign: "center",
          },
        }}
      >
        <DialogContent sx={{ px: 4, pt: 4, pb: 2 }}>
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Session expired
          </Typography>
          <Typography color="text.secondary">
            Please login again to continue.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", px: 4, pb: 3 }}>
          <Button
            variant="contained"
            onClick={handleSessionExpiredOk}
            autoFocus
            sx={{ minWidth: 120, borderRadius: 2 }}
          >
            OK
          </Button>
        </DialogActions>
      </Dialog>
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
};
