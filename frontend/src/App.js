import { MotionConfig } from 'framer-motion';
import "@/index.css";
import "@/App.css";
import { Component, lazy, Suspense, useEffect } from "react";
import { BrowserRouter, MemoryRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { onForegroundMessage } from "@/lib/firebase";
import { Capacitor } from "@capacitor/core";
import GlobalSettings from '@/components/GlobalSettings';
import WakeUpScreen from "@/components/WakeUpScreen";
import LandingPage from "@/pages/LandingPage";
const AuthPage = lazy(() => import('@/pages/AuthPage'));
const CreateEvent = lazy(() => import('@/pages/CreateEvent'));
const CelebrationExperience = lazy(() => import('@/pages/CelebrationExperience'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const PremiumPage = lazy(() => import('@/pages/PremiumPage'));
const HowToCreate = lazy(()=>import('@/pages/HowToCreate'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const SavedCelebration = lazy(()=>import('@/pages/SavedCelebration'));
const SupportPage = lazy(() => import('@/pages/SupportPage'));

const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID || '';

const ProtectedRoute = ({ children }) => {
  const { token } = useAuth();
  return token ? children : <Navigate to="/login" />;
};

const AdminRoute = ({ children }) => {
  const { user } = useAuth();
  return user?.role === 'admin' ? children : <Navigate to="/dashboard" />;
};

class RouteBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="p-8 text-center" role="alert">
      <h1 className="font-heading text-2xl">This page could not open</h1>
      <button className="btn-gold rounded-full px-5 mt-5" onClick={() => window.location.reload()}>Reload page</button>
    </main>;
  }
}

function AppRoutes() {
  const navigate = useNavigate();
  const {token}=useAuth();

  // Android hardware back button — go back if history exists, else exit app
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let App;
    import('@capacitor/app').then(({ App: CapApp }) => {
      App = CapApp;
      App.addListener('backButton', ({ canGoBack }) => {
        const close=document.querySelector('[data-settings-panel] > button');
        if(close){close.click();return;}
        if (canGoBack) {
          navigate(-1);
        } else {
          App.exitApp();
        }
      });
    }).catch(() => {});
    return () => {
      if (App) App.removeAllListeners().catch(() => {});
    };
  }, [navigate]);

  useEffect(() => {
    const unsub = onForegroundMessage(({ title, body }) => {
      toast(title, { description: body });
    });
    return unsub;
  }, []);

  return (
    <div className="App min-h-screen bg-[#0A0F1F]">
      <GlobalSettings signed={!!token}><RouteBoundary><Suspense fallback={<main className="p-10 text-center" role="status">Opening…</main>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/create" element={<ProtectedRoute><CreateEvent /></ProtectedRoute>} />
        <Route path="/celebrate/:eventId" element={<CelebrationExperience />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute><AdminRoute><AdminPage /></AdminRoute></ProtectedRoute>} />
        <Route path="/premium" element={<ProtectedRoute><PremiumPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/how-to-create" element={<HowToCreate/>}/>
        <Route path="/keepsake" element={<SavedCelebration/>}/>
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/support" element={<ProtectedRoute><SupportPage /></ProtectedRoute>} />
        <Route path="*" element={<main className="min-h-screen flex flex-col items-center justify-center gap-5 text-center px-6 text-white">
          <span className="text-amber-200">404</span><h1 className="font-heading text-4xl">Page not found</h1>
          <p>Check the invitation link or return home.</p>
          <button className="btn-gold px-6 rounded-full" onClick={()=>navigate('/')}>Return home</button>
        </main>}/>
      </Routes>
      </Suspense></RouteBoundary></GlobalSettings>
      <Toaster position="top-center" richColors />
    </div>
  );
}

const Router = Capacitor.isNativePlatform() ? MemoryRouter : BrowserRouter;

function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <Router>
          <WakeUpScreen>
            <MotionConfig reducedMotion="user"><AppRoutes /></MotionConfig>
          </WakeUpScreen>
        </Router>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}

export default App;
