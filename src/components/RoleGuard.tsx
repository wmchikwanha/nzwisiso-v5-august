import { type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

interface RoleGuardProps {
  children: ReactNode;
  /** Allow only these roles (others get redirected) */
  allowRoles?: string[];
  /** Block these roles outright (others pass) */
  blockRoles?: string[];
  /** Where to redirect on block. Default: "/" */
  redirectTo?: string;
}

/**
 * Lightweight client-side role gate. Auth/role checks remain enforced in
 * RLS — this component simply prevents UI flashing for users on the wrong
 * surface (e.g. CHWs landing on the clinician dashboard).
 */
export const RoleGuard = ({
  children,
  allowRoles,
  blockRoles,
  redirectTo,
}: RoleGuardProps) => {
  const { user, userRole, loading, rolesLoading } = useAuth();
  if (loading || rolesLoading) return <p className="p-8 text-muted-foreground">Loading access…</p>;
  if (!user) return <Navigate to="/auth" replace />;
  if (userRole === "ethics_auditor" && !allowRoles?.includes("ethics_auditor")) return <Navigate to="/ethics-audit" replace />;
  if (allowRoles && !allowRoles.includes(userRole ?? "")) return <Navigate to={redirectTo ?? "/"} replace />;
  if (blockRoles?.includes(userRole ?? "")) return <Navigate to={redirectTo ?? "/chw"} replace />;
  return <>{children}</>;
};
