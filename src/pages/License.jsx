// License.jsx - License Activation UI
import { useState, useEffect } from 'react';
import { Key, CheckCircle, XCircle, Info, Copy } from 'lucide-react';
import { doToast } from '../utils/toastHelper';
import { useLanguage } from '../contexts/LanguageContext';

export default function License({ onLicenseChanged }) {
    const { t } = useLanguage();
    const [licenseKey, setLicenseKey] = useState('');
    const [licenseInfo, setLicenseInfo] = useState(null);
    const [isLicensed, setIsLicensed] = useState(false);
    const [machineId, setMachineId] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        checkLicenseStatus();
        getMachineId();
    }, []);

    const checkLicenseStatus = async () => {
        if (!window.api?.license) return;
        
        const status = await window.api.license.check();
        setIsLicensed(status.licensed);
        
        if (status.licensed) {
            const info = await window.api.license.getInfo();
            setLicenseInfo(info);
        }
    };

    const getMachineId = async () => {
        if (!window.api?.license) return;
        const id = await window.api.license.getMachineId();
        setMachineId(id);
    };

    const handleActivate = async () => {
        if (!licenseKey.trim()) {
            doToast.t.error('pleaseEnterLicenseKey');
            return;
        }

        setLoading(true);
        try {
            const result = await window.api.license.activate(licenseKey.trim());
            
            if (result.success) {
                doToast.success(result.message);
                setLicenseKey('');
                await checkLicenseStatus();
                if (onLicenseChanged) onLicenseChanged();
            } else {
                doToast.error(result.message);
            }
        } catch (error) {
            doToast.t.error('errorActivatingLicense');
        } finally {
            setLoading(false);
        }
    };

    const handleDeactivate = async () => {
        if (!window.confirm('Are you sure you want to deactivate this license?')) {
            return;
        }

        setLoading(true);
        try {
            const result = await window.api.license.deactivate();
            
            if (result.success) {
                doToast.success(result.message);
                setLicenseInfo(null);
                setIsLicensed(false);
                if (onLicenseChanged) onLicenseChanged();
            } else {
                doToast.error(result.message);
            }
        } catch (error) {
            doToast.error('Deactivation failed: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const copyMachineId = () => {
        navigator.clipboard.writeText(machineId);
        doToast.success(t('copiedToClipboard'));
    };

    return (
        <div className="p-6 max-w-2xl mx-auto space-y-6 bg-gray-50 dark:bg-dark-bg-primary min-h-screen transition-colors duration-300">
            <div className="flex items-center space-x-3 mb-6">
                <Key className="w-8 h-8 text-indigo-600 dark:text-dark-accent-purple" />
                <h1 className="text-3xl font-bold text-gray-900 dark:text-dark-text-primary">{t('licenseManagement')}</h1>
            </div>

            {/* License Status */}
            <div className={`p-6 rounded-xl border-2 backdrop-blur-md transition-all duration-300 ${
                isLicensed 
                    ? 'bg-green-50/80 dark:bg-green-900/20 border-green-200 dark:border-green-700/50 shadow-lg dark:shadow-dark-lg' 
                    : 'bg-red-50/80 dark:bg-red-900/20 border-red-200 dark:border-red-700/50 shadow-lg dark:shadow-dark-lg'
            }`}>
                <div className="flex items-center space-x-3 mb-4">
                    {isLicensed ? (
                        <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
                    ) : (
                        <XCircle className="w-6 h-6 text-red-600 dark:text-red-400" />
                    )}
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-dark-text-primary">
                        {isLicensed ? t('licensed') : t('unlicensed')}
                    </h2>
                </div>

                {isLicensed && licenseInfo && (
                    <div className="space-y-2 text-sm text-gray-700 dark:text-dark-text-secondary">
                        <p><strong className="text-gray-900 dark:text-dark-text-primary">{t('email')}:</strong> {licenseInfo.email}</p>
                        <p><strong className="text-gray-900 dark:text-dark-text-primary">{t('expires')}:</strong> {
                            licenseInfo.expiryDate 
                                ? `${new Date(licenseInfo.expiryDate).toLocaleDateString()} (${licenseInfo.daysRemaining} ${t('daysRemaining')})`
                                : t('never')
                        }</p>
                        <p><strong className="text-gray-900 dark:text-dark-text-primary">{t('machineId')}:</strong> {licenseInfo.machineId}</p>
                    </div>
                )}
            </div>

            {/* Machine ID Display */}
            <div className="bg-blue-50/80 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700/50 rounded-xl p-4 backdrop-blur-md shadow-lg dark:shadow-dark-lg transition-all duration-300">
                <div className="flex items-start space-x-3">
                    <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-sm font-medium text-blue-900 dark:text-blue-300 mb-2">
                            {t('yourMachineId')}:
                        </p>
                        <div className="flex items-center space-x-2">
                            <code className="flex-1 bg-white/80 dark:bg-dark-bg-tertiary/80 px-3 py-2 rounded border border-blue-300 dark:border-blue-600/50 text-xs font-mono text-gray-900 dark:text-dark-text-primary backdrop-blur-sm">
                                {machineId}
                            </code>
                            <button
                                onClick={copyMachineId}
                                className="p-2 bg-blue-600 dark:bg-blue-700 text-white rounded hover:bg-blue-700 dark:hover:bg-blue-600 transition backdrop-blur-sm"
                                title={t('copyMachineId')}
                            >
                                <Copy className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Activation Form */}
            {!isLicensed && (
                <div className="bg-white/80 dark:bg-dark-bg-secondary/80 shadow-xl dark:shadow-dark-xl rounded-xl p-6 border border-gray-200 dark:border-dark-border backdrop-blur-md transition-all duration-300">
                    <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-dark-text-primary">{t('activateLicense')}</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-2">
                                {t('licenseKey')}
                            </label>
                            <textarea
                                value={licenseKey}
                                onChange={(e) => setLicenseKey(e.target.value)}
                                placeholder={t('pasteLicenseKey')}
                                className="w-full p-3 border border-gray-300 dark:border-dark-border rounded-lg focus:ring-2 focus:ring-indigo-500 dark:focus:ring-dark-accent-purple focus:border-indigo-500 dark:focus:border-dark-accent-purple font-mono text-sm bg-white/80 dark:bg-dark-bg-tertiary/80 text-gray-900 dark:text-dark-text-primary backdrop-blur-sm transition-all duration-300"
                                rows={4}
                            />
                        </div>
                        <button
                            onClick={handleActivate}
                            disabled={loading}
                            className="w-full bg-indigo-600 dark:bg-dark-accent-purple text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 dark:hover:bg-purple-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 transition backdrop-blur-sm"
                        >
                            {loading ? t('activating') : t('activateLicense')}
                        </button>
                    </div>
                </div>
            )}

            {/* Deactivation */}
            {isLicensed && (
                <div className="bg-white/80 dark:bg-dark-bg-secondary/80 shadow-xl dark:shadow-dark-xl rounded-xl p-6 border border-gray-200 dark:border-dark-border backdrop-blur-md transition-all duration-300">
                    <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-dark-text-primary">{t('deactivateLicense')}</h3>
                    <p className="text-sm text-gray-600 dark:text-dark-text-secondary mb-4">
                        {t('deactivateWarning')}
                    </p>
                    <button
                        onClick={handleDeactivate}
                        disabled={loading}
                        className="bg-red-600 dark:bg-dark-accent-red text-white px-6 py-2 rounded-lg font-semibold hover:bg-red-700 dark:hover:bg-red-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 transition backdrop-blur-sm"
                    >
                        {loading ? t('deactivating') : t('deactivateLicense')}
                    </button>
                </div>
            )}
        </div>
    );
}
