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
        <div className="p-6 max-w-2xl mx-auto space-y-6">
            <div className="flex items-center space-x-3 mb-6">
                <Key className="w-8 h-8 text-indigo-600" />
                <h1 className="text-3xl font-bold text-gray-900">{t('licenseManagement')}</h1>
            </div>

            {/* License Status */}
            <div className={`p-6 rounded-xl border-2 ${
                isLicensed 
                    ? 'bg-green-50 border-green-200' 
                    : 'bg-red-50 border-red-200'
            }`}>
                <div className="flex items-center space-x-3 mb-4">
                    {isLicensed ? (
                        <CheckCircle className="w-6 h-6 text-green-600" />
                    ) : (
                        <XCircle className="w-6 h-6 text-red-600" />
                    )}
                    <h2 className="text-xl font-semibold">
                        {isLicensed ? t('licensed') : t('unlicensed')}
                    </h2>
                </div>

                {isLicensed && licenseInfo && (
                    <div className="space-y-2 text-sm">
                        <p><strong>{t('email')}:</strong> {licenseInfo.email}</p>
                        <p><strong>{t('expires')}:</strong> {
                            licenseInfo.expiryDate 
                                ? `${new Date(licenseInfo.expiryDate).toLocaleDateString()} (${licenseInfo.daysRemaining} ${t('daysRemaining')})`
                                : t('never')
                        }</p>
                        <p><strong>{t('machineId')}:</strong> {licenseInfo.machineId}</p>
                    </div>
                )}
            </div>

            {/* Machine ID Display */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <div className="flex items-start space-x-3">
                    <Info className="w-5 h-5 text-blue-600 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-sm font-medium text-blue-900 mb-2">
                            {t('yourMachineId')}:
                        </p>
                        <div className="flex items-center space-x-2">
                            <code className="flex-1 bg-white px-3 py-2 rounded border border-blue-300 text-xs font-mono">
                                {machineId}
                            </code>
                            <button
                                onClick={copyMachineId}
                                className="p-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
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
                <div className="bg-white shadow-xl rounded-xl p-6 border border-gray-200">
                    <h3 className="text-lg font-semibold mb-4">{t('activateLicense')}</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                {t('licenseKey')}
                            </label>
                            <textarea
                                value={licenseKey}
                                onChange={(e) => setLicenseKey(e.target.value)}
                                placeholder={t('pasteLicenseKey')}
                                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm"
                                rows={4}
                            />
                        </div>
                        <button
                            onClick={handleActivate}
                            disabled={loading}
                            className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 disabled:bg-gray-400 transition"
                        >
                            {loading ? t('activating') : t('activateLicense')}
                        </button>
                    </div>
                </div>
            )}

            {/* Deactivation */}
            {isLicensed && (
                <div className="bg-white shadow-xl rounded-xl p-6 border border-gray-200">
                    <h3 className="text-lg font-semibold mb-4">{t('deactivateLicense')}</h3>
                    <p className="text-sm text-gray-600 mb-4">
                        {t('deactivateWarning')}
                    </p>
                    <button
                        onClick={handleDeactivate}
                        disabled={loading}
                        className="bg-red-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-red-700 disabled:bg-gray-400 transition"
                    >
                        {loading ? t('deactivating') : t('deactivateLicense')}
                    </button>
                </div>
            )}
        </div>
    );
}
