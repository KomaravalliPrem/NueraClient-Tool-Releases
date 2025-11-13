/**
 * Logger Utility - Development-only logging wrapper
 * 
 * Purpose: Provides a centralized logging mechanism that only outputs in development mode.
 * This reduces console noise in production while making debugging easier.
 * 
 * Usage:
 *   import logger from './logger';
 *   logger.log('Debug message');
 *   logger.warn('Warning message');
 *   logger.error('Error message');
 */

const isDev = import.meta.env.MODE === 'development' || process.env.NODE_ENV === 'development';

const logger = {
  /**
   * Log a message (development-only)
   * @param {...any} args - Arguments to log
   */
  log(...args) {
    if (isDev) {
      console.log(...args);
    }
  },

  /**
   * Log a warning (development-only)
   * @param {...any} args - Arguments to warn
   */
  warn(...args) {
    if (isDev) {
      console.warn(...args);
    }
  },

  /**
   * Log an error (always logged for production debugging)
   * @param {...any} args - Arguments to log as error
   */
  error(...args) {
    // Always log errors, even in production
    console.error(...args);
  },

  /**
   * Log a debug message (development-only)
   * @param {...any} args - Arguments to debug
   */
  debug(...args) {
    if (isDev) {
      console.debug(...args);
    }
  },

  /**
   * Check if in development mode
   * @returns {boolean} - True if in development
   */
  isDevelopment() {
    return isDev;
  },
};

export default logger;
