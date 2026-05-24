import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import ConfigGenerator from '@/pages/ConfigGenerator';
import SSLTLSGuide from '@/pages/SSLTLSGuide';
import SecurityHeaders from '@/pages/SecurityHeaders';
import NginxDocs from '@/pages/NginxDocs';
import CommandTests from '@/pages/CommandTests';
import VulnLab from '@/pages/VulnLab';
import RealTest from '@/pages/RealTest';
import LogAnalyzer from '@/pages/LogAnalyzer';
import CSPParser from '@/pages/CSPParser';
import NginxValidator from '@/pages/NginxValidator';
import RateLimitViz from '@/pages/RateLimitViz';
import CipherTester from '@/pages/CipherTester';
import OneClickVulnRunner from '@/pages/OneClickVulnRunner';
import ValidationProbes from '@/pages/ValidationProbes';
import LiveLabLogs from '@/pages/LiveLabLogs';
import NginxLabConfigEditor from '@/pages/NginxLabConfigEditor';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/scanner" element={<Navigate to="/real-test" replace />} />
        <Route path="/config-generator" element={<ConfigGenerator />} />
        <Route path="/ssl-tls-guide" element={<SSLTLSGuide />} />
        <Route path="/security-headers" element={<SecurityHeaders />} />
        <Route path="/nginx-docs" element={<NginxDocs />} />
        <Route path="/command-tests" element={<CommandTests />} />
        <Route path="/vuln-lab" element={<VulnLab />} />
        <Route path="/one-click-vuln-runner" element={<OneClickVulnRunner />} />
        <Route path="/validation-probes" element={<ValidationProbes />} />
        <Route path="/live-lab-logs" element={<LiveLabLogs />} />
        <Route path="/lab-config-editor" element={<NginxLabConfigEditor />} />
        <Route path="/real-test" element={<RealTest />} />
        <Route path="/log-analyzer" element={<LogAnalyzer />} />
        <Route path="/csp-parser" element={<CSPParser />} />
        <Route path="/nginx-validator" element={<NginxValidator />} />
        <Route path="/rate-limit-viz" element={<RateLimitViz />} />
        <Route path="/cipher-tester" element={<CipherTester />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
