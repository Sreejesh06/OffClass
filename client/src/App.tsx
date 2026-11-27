import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouteChangeFocus } from "./components/RouteChangeFocus";
import { ThemeProvider } from "./components/ThemeProvider";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";
import './App.css';

const Home = React.lazy(() => import('./pages/Home').then(m => ({ default: m.Home })));
const Login = React.lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const Signup = React.lazy(() => import('./pages/Signup').then(m => ({ default: m.Signup })));
const ForgotPassword = React.lazy(() => import('./pages/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const ResetPassword = React.lazy(() => import('./pages/ResetPassword').then(m => ({ default: m.ResetPassword })));
const Verify = React.lazy(() => import('./pages/Verify').then(m => ({ default: m.Verify })));
const VerifyEmail = React.lazy(() => import('./pages/VerifyEmail').then(m => ({ default: m.VerifyEmail })));
const ProfilePortfolio = React.lazy(() => import('./pages/ProfilePortfolio').then(m => ({ default: m.ProfilePortfolio })));
const HallOfFame = React.lazy(() => import('./pages/HallOfFame').then(m => ({ default: m.HallOfFame })));
const SpotlightCompose = React.lazy(() => import('./pages/SpotlightCompose').then(m => ({ default: m.SpotlightCompose })));
const Leaderboard = React.lazy(() => import('./pages/Leaderboard').then(m => ({ default: m.Leaderboard })));
const Houses = React.lazy(() => import('./pages/Houses').then(m => ({ default: m.Houses })));
const Redeem = React.lazy(() => import('./pages/Redeem').then(m => ({ default: m.Redeem })));
const Complaints = React.lazy(() => import('./pages/Complaints').then(m => ({ default: m.Complaints })));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const OpportunityBoard = React.lazy(() => import('./pages/OpportunityBoard').then(m => ({ default: m.OpportunityBoard })));
const OpportunityCompose = React.lazy(() => import('./pages/OpportunityCompose').then(m => ({ default: m.OpportunityCompose })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      refetchOnWindowFocus: false,
    },
  },
});

function StudioPageFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[65vh] w-full flex-col items-center justify-center gap-4 bg-background px-6 py-20 text-foreground"
    >
      <div className="flex items-center gap-2.5 rounded-full border border-border bg-card px-4 py-2 shadow-2xs">
        <span className="size-2 rounded-full bg-primary animate-pulse" aria-hidden="true" />
        <span className="font-mono text-xs font-medium tracking-wider uppercase text-muted-foreground">
          Loading Cryptid
        </span>
      </div>
      <div className="w-full max-w-md space-y-2.5">
        <div className="h-2.5 w-2/3 mx-auto rounded-full bg-secondary animate-pulse" />
        <div className="h-2 w-1/2 mx-auto rounded-full bg-secondary/70 animate-pulse" />
      </div>
    </div>
  );
}

function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <Layout>
        <Outlet />
      </Layout>
    </ProtectedRoute>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <RouteChangeFocus />
            <Suspense fallback={<StudioPageFallback />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/verify" element={<Layout><Verify /></Layout>} />
                <Route path="/verify/:id" element={<Layout><Verify /></Layout>} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/hall-of-fame" element={<Layout><HallOfFame /></Layout>} />
                <Route path="/hall-of-fame/new" element={<Layout><SpotlightCompose /></Layout>} />
                <Route path="/complaints" element={<Layout><Complaints /></Layout>} />
                {/* Public routes — no login needed */}
                <Route path="/profile/:userId" element={<Layout><ProfilePortfolio /></Layout>} />
                <Route path="/leaderboard" element={<Layout><Leaderboard /></Layout>} />
                <Route path="/houses" element={<Layout><Houses /></Layout>} />

                <Route element={<ProtectedLayout />}>
                  <Route path="/profile" element={<ProfilePortfolio />} />
                  <Route path="/redeem" element={<Redeem />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/opportunities" element={<OpportunityBoard />} />
                  <Route path="/opportunities/new" element={<OpportunityCompose />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
