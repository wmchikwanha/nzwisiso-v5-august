import { Navigate } from "react-router-dom";
import { LockKeyhole, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EthicsEvidence } from "@/components/governance/EthicsEvidence";
import { GovernanceDialog } from "@/components/governance/GovernanceDialog";
import { PrototypeLimits } from "@/components/PrototypeLimits";
import { Footer } from "@/components/Footer";

export default function EthicsAudit() {
  const { user, userRole, loading, rolesLoading, signOut } = useAuth();
  if (loading || rolesLoading) return <p className="p-8 text-muted-foreground">Loading auditor access…</p>;
  if (!user) return <Navigate to="/auth" replace />;
  if (userRole !== "ethics_auditor" && userRole !== "admin") return <Navigate to="/" replace />;
  return <div className="min-h-screen flex flex-col bg-background">
    <header className="border-b">
      <div className="mx-auto max-w-7xl px-4 py-5 flex flex-wrap items-center justify-between gap-4">
        <div><p className="text-sm font-medium text-primary">Nzwisiso</p><h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-6 w-6 shrink-0" /> Ethics Auditor</h1></div>
        <div className="flex flex-wrap items-center gap-2"><Badge variant="secondary" className="gap-1"><LockKeyhole className="h-3 w-3" /> Read-only oversight</Badge><GovernanceDialog /><Button variant="outline" onClick={() => void signOut()}><LogOut className="h-4 w-4" /> Sign out</Button></div>
      </div>
    </header>
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 space-y-6">
      <p className="text-sm text-muted-foreground">Research evidence only. No clinical editing, approvals, team management or audio playback. Recorded evidence does not constitute ethics approval or clinical evaluation.</p>
      <PrototypeLimits />
      <EthicsEvidence />
    </main>
    <Footer />
  </div>;
}