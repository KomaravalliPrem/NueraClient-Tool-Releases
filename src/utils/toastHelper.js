/**
 * Toast Helper Utility
 * 
 * This utility provides guarded toast functions that respect the `showNotifications` setting
 * from the application settings (window.appSettings.app.showNotifications).
 * 
 * Usage:
 *   import { doToast } from '../utils/toastHelper';
 *   doToast.success('Operation completed!');
 *   doToast.error('Something went wrong.');
 *   doToast.info('For your information...');
 *   doToast.warning('Be careful!');
 * 
 * The toast will only be shown if showNotifications is true in the Settings.
 * Note: All notifications are gated through this central location, so disabling
 * "Show Desktop Notifications" in Settings will disable all toasts app-wide.
 */

import { toast } from 'react-toastify';

/**
 * Gets the current showNotifications setting from window.appSettings.
 * Defaults to true if not available (safe fallback for app startup).
 */
const isNotificationsEnabled = () => {
  try {
    const enabled = window?.appSettings?.app?.showNotifications;
    // Explicitly check if it's false; undefined or missing means enabled (true)
    return enabled !== false;
  } catch (e) {
    return true; // Default to true if there's any error
  }
};

/**
 * Guarded toast object with success, error, info, and warning methods.
 * Each method checks isNotificationsEnabled() before calling the actual toast.
 * This ensures the "Show Desktop Notifications" setting is respected everywhere.
 */
export const doToast = {
  success: (message) => {
    if (isNotificationsEnabled()) {
      toast.success(message);
    }
  },
  error: (message) => {
    if (isNotificationsEnabled()) {
      toast.error(message);
    }
  },
  info: (message) => {
    if (isNotificationsEnabled()) {
      toast.info(message);
    }
  },
  warning: (message) => {
    if (isNotificationsEnabled()) {
      toast.warning(message);
    }
  }
};

export default doToast;
