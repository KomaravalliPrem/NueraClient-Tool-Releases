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
    <div className="min-h-screen bg-slack-background flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-slack-primary/10 rounded-full mb-4">
            <FiKey className="text-slack-primary text-3xl" />
          </div>
          <h1 className="text-2xl font-bold text-slack-text">{t('licenseActivationRequired')}</h1>
          <p className="text-slack-muted mt-2">{t('enterLicenseKey')}</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slack-text mb-2">
              {t('licenseKey')}
            </label>
            <input
              type="text"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder={t('licenseKey')}
              className="w-full px-4 py-2 border border-slack-border rounded-lg focus:ring-2 focus:ring-slack-accent focus:border-transparent"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slack-text mb-2">
              {t('machineId')}
            </label>
            <div className="px-4 py-2 bg-slack-background border border-slack-border rounded-lg text-sm text-slack-muted font-mono break-all">
              {machineId || t('loading')}
            </div>
            <p className="text-xs text-slack-muted mt-1">
              {t('provideMachineId')}
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={handleActivate}
              disabled={loading}
              className="flex-1 bg-slack-primary text-white py-2 px-4 rounded-lg hover:bg-slack-hover disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
            >
              {loading ? t('activating') : t('activateLicense')}
            </button>
            <button
              onClick={handleExit}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 border border-slack-border rounded-lg hover:bg-slack-background disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <FiX /> {t('exit')}
            </button>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-slack-border text-center">
          <p className="text-sm text-slack-muted">
            {t('needLicense')}{' '}
            <a href="mailto:support@example.com" className="text-slack-primary hover:underline">
              support@example.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
