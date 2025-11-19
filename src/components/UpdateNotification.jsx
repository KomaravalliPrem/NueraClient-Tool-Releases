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
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 rounded-2xl shadow-2xl dark:shadow-dark-2xl max-w-md w-full p-6 relative backdrop-blur-md border border-gray-200/50 dark:border-dark-border/50 transition-all duration-300">
                {/* Close button */}
                {notification.type !== 'downloading' && (
                    <button
                        onClick={handleDismiss}
                        className="absolute top-4 right-4 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-all duration-300 p-1 rounded-lg hover:bg-gray-100/50 dark:hover:bg-slate-700/50 backdrop-blur-sm"
                    >
                        <X className="w-5 h-5" />
                    </button>
                )}

                {/* Icon */}
                <div className="flex justify-center mb-4">
                    {notification.type === 'downloading' ? (
                        <div className="w-16 h-16 bg-blue-100/80 dark:bg-blue-900/60 rounded-full flex items-center justify-center backdrop-blur-sm border border-blue-200/50 dark:border-blue-700/50">
                            <RefreshCw className="w-8 h-8 text-blue-600 dark:text-blue-400 animate-spin" />
                        </div>
                    ) : (
                        <div className="w-16 h-16 bg-indigo-100/80 dark:bg-indigo-900/60 rounded-full flex items-center justify-center backdrop-blur-sm border border-indigo-200/50 dark:border-indigo-700/50">
                            <Download className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                        </div>
                    )}
                </div>

                {/* Content */}
                <div className="text-center">
                    {notification.type === 'available' && (
                        <>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-dark-text-primary mb-2">
                                Update Available
                            </h3>
                            <p className="text-gray-600 dark:text-dark-text-secondary mb-4">
                                Version <span className="font-semibold text-indigo-600 dark:text-indigo-400">{notification.version}</span> is now available.
                                <br />
                                Downloading in the background...
                            </p>
                        </>
                    )}

                    {notification.type === 'downloading' && (
                        <>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-dark-text-primary mb-2">
                                Downloading Update
                            </h3>
                            <p className="text-gray-600 dark:text-dark-text-secondary mb-4">
                                Version <span className="font-semibold text-blue-600 dark:text-blue-400">{notification.version}</span>
                            </p>
                            <div className="w-full bg-gray-200/80 dark:bg-slate-700/80 rounded-full h-3 mb-2 backdrop-blur-sm">
                                <div
                                    className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-500 dark:to-indigo-500 h-3 rounded-full transition-all duration-300 shadow-sm"
                                    style={{ width: `${downloadProgress}%` }}
                                ></div>
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{Math.round(downloadProgress)}% complete</p>
                        </>
                    )}

                    {notification.type === 'ready' && (
                        <>
                            <h3 className="text-xl font-bold text-gray-900 dark:text-dark-text-primary mb-2">
                                Update Ready! 🎉
                            </h3>
                            <p className="text-gray-600 dark:text-dark-text-secondary mb-6">
                                Version <span className="font-semibold text-indigo-600 dark:text-indigo-400">{notification.version}</span> has been downloaded.
                                <br />
                                Restart now to install the update.
                            </p>
                            <div className="flex space-x-3">
                                <button
                                    onClick={handleDismiss}
                                    className="flex-1 px-4 py-2 bg-gray-200/80 dark:bg-slate-700/80 hover:bg-gray-300/80 dark:hover:bg-slate-600/80 text-gray-700 dark:text-dark-text-primary rounded-lg font-medium backdrop-blur-sm transition-all duration-300 shadow-sm hover:shadow-md"
                                >
                                    Later
                                </button>
                                <button
                                    onClick={handleInstall}
                                    className="flex-1 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-700 dark:to-purple-700 hover:from-indigo-700 hover:to-purple-700 dark:hover:from-indigo-600 dark:hover:to-purple-600 text-white rounded-lg font-medium backdrop-blur-sm transition-all duration-300 shadow-lg hover:shadow-xl"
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
