import "./lib/i18n";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import PatientIntake from "./pages/PatientIntake";
import SelfAssess from "./pages/SelfAssess";
import FacilityPortal from "./pages/FacilityPortal";
import CHWDashboard from "./pages/CHWDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import ModelInfo from "./pages/ModelInfo";
import EthicsAudit from "./pages/EthicsAudit";
import { RoleGuard } from "./components/RoleGuard";
import { PilotBanner } from "./components/PilotBanner";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <PilotBanner />
          <Routes>
            <Route
              path="/"
              element={
                <RoleGuard blockRoles={["chw"]} redirectTo="/chw">
                  <Index />
                </RoleGuard>
              }
            />
            <Route path="/auth" element={<Auth />} />
            <Route path="/ethics-audit" element={<RoleGuard allowRoles={["ethics_auditor", "admin"]}><EthicsAudit /></RoleGuard>} />
            <Route path="/self-assess" element={<SelfAssess />} />
            <Route path="/model-info" element={<ModelInfo />} />
            <Route path="/intake/:token" element={<PatientIntake />} />
            <Route
              path="/facility"
              element={
                <RoleGuard blockRoles={["chw"]} redirectTo="/chw">
                  <FacilityPortal />
                </RoleGuard>
              }
            />
            <Route
              path="/chw"
              element={
                <RoleGuard allowRoles={["chw", "admin"]}>
                  <CHWDashboard />
                </RoleGuard>
              }
            />
            <Route
              path="/admin"
              element={
                <RoleGuard allowRoles={["admin"]}>
                  <AdminDashboard />
                </RoleGuard>
              }
            />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
