import { useEffect } from "react";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { isAccessTokenExpired, logoutExpiredSession } from "../../utils/authSession";

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export default function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { user } = useAuth();
  const location = useLocation();
  const accessToken = localStorage.getItem("access");
  const tokenExpired = isAccessTokenExpired();

  useEffect(() => {
    if (accessToken && tokenExpired) {
      logoutExpiredSession();
    }
  }, [accessToken, tokenExpired]);

  if (!accessToken || !user) {
    return <Navigate to="/" replace state={{ from: location }} />;
  }

  if (tokenExpired) {
    return null;
  }

  if (requireAdmin && user.role !== "ADMIN") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
