// src/App.jsx
import { HashRouter as Router, Routes, Route } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { doToast } from "./utils/toastHelper";

import Layout from "./components/Layout";
import ErrorBoundary from './components/ErrorBoundary';
import UpdateNotification from './components/UpdateNotification';
import LicenseActivation from './pages/LicenseActivation';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { useEffect, useState } from 'react';
import Dashboard from "./pages/Dashboard";
import Connections from "./pages/Connections";
import Subscribe from "./pages/Subscribe";
import Publish from "./pages/Publish";
import Analytics from "./pages/Analytics";
import Script from "./pages/Script";
import Log from "./pages/Log";
import About from "./pages/About";
import AiSuggestions from "./pages/AiSuggestions";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import SerialPort from "./pages/SerialPort";
import Plugins from "./pages/Plugins";
import License from "./pages/License";

export default function App() {
  const [isLicensed, setIsLicensed] = useState(null);

  const checkLicense = () => {
    window.api.license.check().then(result => {
      setIsLicensed(result.licensed);
    });
  };

  // On app mount, fetch current settings and subscribe to runtime updates.
  useEffect(() => {
    checkLicense();
    // Check license every 5 minutes
    const interval = setInterval(checkLicense, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const applySettingsToWindow = (s) => {
      try {
        window.appSettings = s || {};
        // Dispatch a DOM event so other parts of the app can listen
        window.dispatchEvent(new CustomEvent('app-settings-changed', { detail: s }));
        console.log('App: Applied settings to window.appSettings');
      } catch (e) {
        console.warn('App: Failed to apply settings to window', e);
      }
    };

    if (typeof window !== 'undefined' && window.api && window.api.getSettings) {
      window.api.getSettings().then(applySettingsToWindow).catch(err => console.warn('Failed to get settings on mount', err));
    }

    // Subscribe to settings updates broadcast from main
    let cleanup;
    if (typeof window !== 'undefined' && window.api && window.api.onSettingsUpdated) {
      cleanup = window.api.onSettingsUpdated((newSettings) => {
        applySettingsToWindow(newSettings);
      });
    }

    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, []);

  // Global listener for plugin toasts forwarded from main process
  useEffect(() => {
    if (typeof window !== 'undefined' && window.api && typeof window.api.on === 'function') {
      const unsub = window.api.on('plugin-toast', (payload) => {
        try {
          if (!payload) return;
          const message = payload.message || String(payload || '');
          const level = (payload.level || 'info').toLowerCase();
          switch (level) {
            case 'success':
            case 'ok':
              doToast.success(message);
              break;
            case 'error':
            case 'danger':
              doToast.error(message);
              break;
            case 'warning':
              doToast.warning(message);
              break;
            default:
              doToast.info(message);
          }
        } catch (e) {
          console.warn('Failed to show plugin toast:', e);
        }
      });

      return () => {
        if (typeof unsub === 'function') unsub();
      };
    }
  }, []);

  if (isLicensed === null) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <ThemeProvider>
      <LanguageProvider>
        {!isLicensed ? (
          <>
            <LicenseActivation onLicenseActivated={checkLicense} />
            <ToastContainer 
              position="top-right" 
              autoClose={3000}
              newestOnTop={true}
              limit={4}
              pauseOnHover={true}
              theme="light"
              toastClassName="!bg-white/80 dark:!bg-slate-800/80 !backdrop-blur-md !border !border-gray-200/50 dark:!border-gray-600/50 !shadow-xl dark:!shadow-dark-xl !rounded-lg"
              bodyClassName="!text-gray-800 dark:!text-gray-100 !font-medium"
              progressClassName="!bg-gradient-to-r !from-indigo-500 !to-purple-500"
              style={{ top: '72px' }}
            />
          </>
        ) : (
          <>
            <Router>
              <ErrorBoundary>
                <Layout>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/connections" element={<Connections />} />
                    <Route path="/subscribe" element={<Subscribe />} />
                    <Route path="/publish" element={<Publish />} />
                    <Route path="/analytics" element={<Analytics />} />
                    <Route path="/script" element={<Script />} />
                    <Route path="/log" element={<Log />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/ai-suggestions" element={<AiSuggestions />} />
                    <Route path="/profile" element={<Profile />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/serial-port" element={<SerialPort />} />
                    <Route path="/plugins" element={<Plugins />} />
                    <Route path="/license" element={<License onLicenseChanged={checkLicense} />} />
                  </Routes>
                </Layout>
              </ErrorBoundary>
            </Router>
            <ToastContainer 
              position="top-right" 
              autoClose={3000}
              newestOnTop={true}
              limit={4}
              pauseOnHover={true}
              theme="light"
              toastClassName="!bg-white/80 dark:!bg-slate-800/80 !backdrop-blur-md !border !border-gray-200/50 dark:!border-gray-600/50 !shadow-xl dark:!shadow-dark-xl !rounded-lg"
              bodyClassName="!text-gray-800 dark:!text-gray-100 !font-medium"
              progressClassName="!bg-gradient-to-r !from-indigo-500 !to-purple-500"
              style={{ top: '72px' }}
            />
            <UpdateNotification />
          </>
        )}
      </LanguageProvider>
    </ThemeProvider>
  );
}