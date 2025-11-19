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

// Keep a small in-memory map of recent toasts to avoid repetition.
// Keyed by a stable key (type + '::' + message). Entries expire after `DEDUP_WINDOW_MS`.
const recentToasts = new Map();
const DEDUP_WINDOW_MS = 5000; // 5 seconds

function cleanupRecentToasts() {
  const now = Date.now();
  for (const [k, ts] of recentToasts.entries()) {
    if (now - ts > DEDUP_WINDOW_MS) recentToasts.delete(k);
  }
}

setInterval(() => cleanupRecentToasts(), 3000);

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
      const key = `success::${String(message)}`;
      if (toast.isActive(key) || recentToasts.has(key)) return;
      recentToasts.set(key, Date.now());
      toast.success(message, { toastId: key, pauseOnHover: true, pauseOnFocusLoss: true });
    }
  },
  error: (message) => {
    if (isNotificationsEnabled()) {
      const key = `error::${String(message)}`;
      if (toast.isActive(key) || recentToasts.has(key)) return;
      recentToasts.set(key, Date.now());
      toast.error(message, { toastId: key, pauseOnHover: true, pauseOnFocusLoss: true });
    }
  },
  info: (message) => {
    if (isNotificationsEnabled()) {
      const key = `info::${String(message)}`;
      if (toast.isActive(key) || recentToasts.has(key)) return;
      recentToasts.set(key, Date.now());
      toast.info(message, { toastId: key, pauseOnHover: true, pauseOnFocusLoss: true });
    }
  },
  warning: (message) => {
    if (isNotificationsEnabled()) {
      const key = `warning::${String(message)}`;
      if (toast.isActive(key) || recentToasts.has(key)) return;
      recentToasts.set(key, Date.now());
      toast.warning(message, { toastId: key, pauseOnHover: true, pauseOnFocusLoss: true });
    }
  },
  
  /**
   * Translation-aware toast methods
   * Usage: doToast.t.success('translationKey', { param: 'value' })
   */
  t: {
    success: (key, params) => {
      if (isNotificationsEnabled()) {
        const message = getTranslation(key, params);
        const id = `success::${String(message)}`;
        if (toast.isActive(id) || recentToasts.has(id)) return;
        recentToasts.set(id, Date.now());
        toast.success(message, { toastId: id, pauseOnHover: true, pauseOnFocusLoss: true });
      }
    },
    error: (key, params) => {
      if (isNotificationsEnabled()) {
        const message = getTranslation(key, params);
        const id = `error::${String(message)}`;
        if (toast.isActive(id) || recentToasts.has(id)) return;
        recentToasts.set(id, Date.now());
        toast.error(message, { toastId: id, pauseOnHover: true, pauseOnFocusLoss: true });
      }
    },
    info: (key, params) => {
      if (isNotificationsEnabled()) {
        const message = getTranslation(key, params);
        const id = `info::${String(message)}`;
        if (toast.isActive(id) || recentToasts.has(id)) return;
        recentToasts.set(id, Date.now());
        toast.info(message, { toastId: id, pauseOnHover: true, pauseOnFocusLoss: true });
      }
    },
    warning: (key, params) => {
      if (isNotificationsEnabled()) {
        const message = getTranslation(key, params);
        const id = `warning::${String(message)}`;
        if (toast.isActive(id) || recentToasts.has(id)) return;
        recentToasts.set(id, Date.now());
        toast.warning(message, { toastId: id, pauseOnHover: true, pauseOnFocusLoss: true });
      }
    }
  }
};

export default doToast;
