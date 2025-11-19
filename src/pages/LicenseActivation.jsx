import { useState, useEffect } from 'react';
import { FiKey, FiX } from 'react-icons/fi';
import { useLanguage } from '../contexts/LanguageContext';

export default function LicenseActivation({ onLicenseActivated }) {
  const { t } = useLanguage();
  const [licenseKey, setLicenseKey] = useState('');
  const [machineId, setMachineId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    window.api.license.getMachineId().then(setMachineId);
  }, []);

  const handleActivate = async () => {
    if (!licenseKey.trim()) {
      setError('Please enter a license key');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await window.api.license.activate(licenseKey.trim());
      
      if (result.success) {
        onLicenseActivated();
      } else {
        setError(result.message || 'License activation failed');
      }
    } catch (err) {
      setError('Failed to activate license: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExit = () => {
    if (window.confirm('Are you sure you want to exit the application?')) {
      window.close();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-slate-900 flex items-center justify-center p-4 transition-colors duration-300">
      {/* Glassmorphism background */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-pink-500/10 dark:from-purple-500/20 dark:via-indigo-500/10 dark:to-blue-500/20"></div>
      
      <div className="relative bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl border border-white/20 dark:border-gray-700/50 rounded-2xl shadow-2xl dark:shadow-dark-xl max-w-md w-full p-8 transition-all duration-300">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-500/10 dark:bg-purple-500/20 rounded-full mb-4 backdrop-blur-sm">
            <FiKey className="text-indigo-600 dark:text-purple-400 text-3xl" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t('licenseActivationRequired')}</h1>
          <p className="text-gray-600 dark:text-gray-300 mt-2">{t('enterLicenseKey')}</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('licenseKey')}
            </label>
            <input
              type="text"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder={t('licenseKey')}
              className="w-full px-4 py-2 bg-white/50 dark:bg-gray-700/50 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:focus:ring-purple-500 focus:border-transparent backdrop-blur-sm text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 transition-all duration-200"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {t('machineId')}
            </label>
            <div className="px-4 py-2 bg-gray-50/80 dark:bg-gray-700/50 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-600 dark:text-gray-300 font-mono break-all backdrop-blur-sm">
              {machineId || t('loading')}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {t('provideMachineId')}
            </p>
          </div>

          {error && (
            <div className="bg-red-50/80 dark:bg-red-900/30 border border-red-200 dark:border-red-700/50 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg text-sm backdrop-blur-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={handleActivate}
              disabled={loading}
              className="flex-1 bg-indigo-600 dark:bg-purple-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 dark:hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              {loading ? t('activating') : t('activateLicense')}
            </button>
            <button
              onClick={handleExit}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-white/50 dark:bg-gray-700/50 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 text-gray-700 dark:text-gray-300 backdrop-blur-sm"
            >
              <FiX /> {t('exit')}
            </button>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t('needLicense')}{' '}
            <a href="mailto:support@example.com" className="text-indigo-600 dark:text-purple-400 hover:underline">
              support@example.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
