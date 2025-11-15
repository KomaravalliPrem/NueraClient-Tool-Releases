// src/components/UpdateNotification.jsx
import { useState, useEffect } from 'react';
import { Download, X, RefreshCw } from 'lucide-react';

export default function UpdateNotification() {
    const [notification, setNotification] = useState(null);
    const [downloadProgress, setDownloadProgress] = useState(0);

    useEffect(() => {
        // Listen for update available
        const unsubAvailable = window.api.update.onUpdateAvailable((info) => {
            setNotification({
                type: 'available',
                version: info.version,
                releaseDate: info.releaseDate
            });
        });

        // Listen for download progress
        const unsubProgress = window.api.on('update-download-progress', (progress) => {
            setDownloadProgress(progress.percent);
            setNotification(prev => {
                if (prev?.type === 'available') {
                    return { ...prev, type: 'downloading' };
                }
                return prev;
            });
        });

        // Listen for update downloaded
        const unsubDownloaded = window.api.update.onUpdateDownloaded((info) => {
            setNotification({
                type: 'ready',
                version: info.version
            });
        });

        return () => {
            unsubAvailable();
            unsubProgress();
            unsubDownloaded();
        };
    }, []);

    const handleInstall = () => {
        window.api.update.installAndRestart();
    };

    const handleDismiss = () => {
        setNotification(null);
    };

    if (!notification) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 relative animate-fadeIn">
                {/* Close button */}
                {notification.type !== 'downloading' && (
                    <button
                        onClick={handleDismiss}
                        className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition"
                    >
                        <X className="w-5 h-5" />
                    </button>
                )}

                {/* Icon */}
                <div className="flex justify-center mb-4">
                    {notification.type === 'downloading' ? (
                        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                            <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
                        </div>
                    ) : (
                        <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center">
                            <Download className="w-8 h-8 text-indigo-600" />
                        </div>
                    )}
                </div>

                {/* Content */}
                <div className="text-center">
                    {notification.type === 'available' && (
                        <>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">
                                Update Available
                            </h3>
                            <p className="text-gray-600 mb-4">
                                Version <span className="font-semibold text-indigo-600">{notification.version}</span> is now available.
                                <br />
                                Downloading in the background...
                            </p>
                        </>
                    )}

                    {notification.type === 'downloading' && (
                        <>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">
                                Downloading Update
                            </h3>
                            <p className="text-gray-600 mb-4">
                                Version <span className="font-semibold text-blue-600">{notification.version}</span>
                            </p>
                            <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
                                <div
                                    className="bg-blue-600 h-3 rounded-full transition-all duration-300"
                                    style={{ width: `${downloadProgress}%` }}
                                ></div>
                            </div>
                            <p className="text-sm text-gray-500">{Math.round(downloadProgress)}% complete</p>
                        </>
                    )}

                    {notification.type === 'ready' && (
                        <>
                            <h3 className="text-xl font-bold text-gray-900 mb-2">
                                Update Ready! 🎉
                            </h3>
                            <p className="text-gray-600 mb-6">
                                Version <span className="font-semibold text-indigo-600">{notification.version}</span> has been downloaded.
                                <br />
                                Restart now to install the update.
                            </p>
                            <div className="flex space-x-3">
                                <button
                                    onClick={handleDismiss}
                                    className="flex-1 px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg font-medium transition"
                                >
                                    Later
                                </button>
                                <button
                                    onClick={handleInstall}
                                    className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition"
                                >
                                    Restart Now
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
