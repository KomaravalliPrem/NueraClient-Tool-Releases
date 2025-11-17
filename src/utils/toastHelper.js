/**
 * Toast Helper Utility with Translation Support
 * 
 * This utility provides guarded toast functions that respect the `showNotifications` setting
 * and support multilingual notifications.
 * 
 * Usage:
 *   import { doToast } from '../utils/toastHelper';
 *   doToast.success('Operation completed!'); // Direct message (backward compatible)
 *   doToast.t.success('settingsSaved'); // Translation key (recommended)
 * 
 * The toast will only be shown if showNotifications is true in the Settings.
 */

import { toast } from 'react-toastify';

/**
 * Gets the current showNotifications setting from window.appSettings.
 * Defaults to true if not available (safe fallback for app startup).
 */
const isNotificationsEnabled = () => {
  try {
    const enabled = window?.appSettings?.app?.showNotifications;
    return enabled !== false;
  } catch {
    return true;
  }
};

/**
 * Gets translation function from window context.
 * Falls back to returning the key if translation is not available.
 */
const getTranslation = (key, params = {}) => {
  try {
    // Wait a bit for window.__translate to be available
    const maxAttempts = 10;
    let attempts = 0;
    
    const tryTranslate = () => {
      if (window.__translate && typeof window.__translate === 'function') {
        let translated = window.__translate(key);
        // Replace parameters in the translated string
        Object.keys(params).forEach(paramKey => {
          translated = translated.replace(`{${paramKey}}`, params[paramKey]);
        });
        return translated;
      }
      return null;
    };
    
    // Try immediately first
    const result = tryTranslate();
    if (result) return result;
    
    // If not available, return key as fallback
    // The translation will be applied when the component re-renders
    return key;
  } catch {
    return key;
  }
};

/**
 * Standard toast object (backward compatible - accepts direct messages)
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
  },
  
  /**
   * Translation-aware toast methods
   * Usage: doToast.t.success('translationKey', { param: 'value' })
   */
  t: {
    success: (key, params) => {
      if (isNotificationsEnabled()) {
        toast.success(getTranslation(key, params));
      }
    },
    error: (key, params) => {
      if (isNotificationsEnabled()) {
        toast.error(getTranslation(key, params));
      }
    },
    info: (key, params) => {
      if (isNotificationsEnabled()) {
        toast.info(getTranslation(key, params));
      }
    },
    warning: (key, params) => {
      if (isNotificationsEnabled()) {
        toast.warning(getTranslation(key, params));
      }
    }
  }
};

export default doToast;
