// ProductionLogger.js - Secure logging system for production
import fs from 'fs/promises';
import path from 'path';
import { app } from 'electron';

class ProductionLogger {
    constructor() {
        this.logLevel = process.env.LOG_LEVEL || 'error';
        this.maxLogSize = 10 * 1024 * 1024; // 10MB
        this.maxLogFiles = 5;
        this.logDir = path.join(app.getPath('userData'), 'logs');
        this.currentLogFile = path.join(this.logDir, 'app.log');
        
        this.levels = {
            debug: 0,
            info: 1,
            warn: 2,
            error: 3
        };
        
        this.init();
    }

    async init() {
        try {
            await fs.mkdir(this.logDir, { recursive: true });
        } catch (error) {
            console.error('Failed to create log directory:', error);
        }
    }

    shouldLog(level) {
        return this.levels[level] >= this.levels[this.logLevel];
    }

    async rotateLogIfNeeded() {
        try {
            const stats = await fs.stat(this.currentLogFile);
            if (stats.size > this.maxLogSize) {
                // Rotate logs
                for (let i = this.maxLogFiles - 1; i > 0; i--) {
                    const oldFile = path.join(this.logDir, `app.log.${i}`);
                    const newFile = path.join(this.logDir, `app.log.${i + 1}`);
                    try {
                        await fs.rename(oldFile, newFile);
                    } catch (error) {
                        // File might not exist, ignore
                    }
                }
                
                // Move current log to .1
                await fs.rename(this.currentLogFile, path.join(this.logDir, 'app.log.1'));
            }
        } catch (error) {
            // Log file might not exist yet, ignore
        }
    }

    async writeLog(level, message, meta = {}) {
        if (!this.shouldLog(level)) return;

        try {
            await this.rotateLogIfNeeded();

            const timestamp = new Date().toISOString();
            const logEntry = {
                timestamp,
                level: level.toUpperCase(),
                message,
                ...meta
            };

            // Remove sensitive data
            const sanitized = this.sanitizeLogEntry(logEntry);
            const logLine = JSON.stringify(sanitized) + '\n';

            await fs.appendFile(this.currentLogFile, logLine);
        } catch (error) {
            console.error('Failed to write log:', error);
        }
    }

    sanitizeLogEntry(entry) {
        const sanitized = { ...entry };
        
        // Remove sensitive fields
        const sensitiveFields = ['password', 'apiKey', 'token', 'secret', 'key'];
        
        function removeSensitive(obj) {
            if (typeof obj !== 'object' || obj === null) return obj;
            
            const cleaned = {};
            for (const [key, value] of Object.entries(obj)) {
                if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
                    cleaned[key] = '[REDACTED]';
                } else if (typeof value === 'object') {
                    cleaned[key] = removeSensitive(value);
                } else {
                    cleaned[key] = value;
                }
            }
            return cleaned;
        }

        return removeSensitive(sanitized);
    }

    debug(message, meta) {
        this.writeLog('debug', message, meta);
    }

    info(message, meta) {
        this.writeLog('info', message, meta);
    }

    warn(message, meta) {
        this.writeLog('warn', message, meta);
    }

    error(message, meta) {
        this.writeLog('error', message, meta);
    }

    // Get recent logs for debugging
    async getRecentLogs(lines = 100) {
        try {
            const content = await fs.readFile(this.currentLogFile, 'utf8');
            const logLines = content.trim().split('\n');
            return logLines.slice(-lines).map(line => {
                try {
                    return JSON.parse(line);
                } catch {
                    return { message: line, level: 'UNKNOWN' };
                }
            });
        } catch (error) {
            return [];
        }
    }
}

export default ProductionLogger;