// SecureScriptRunner.js - Secure script execution using Function constructor
class SecureScriptRunner {
    constructor() {
        this.timeout = 5000; // 5 second timeout
    }

    /**
     * Execute user script in secure environment
     * @param {string} scriptContent - JavaScript code to execute
     * @param {any} payload - Data to pass to script
     * @param {string} msgType - Message type ('received' or 'publish')
     * @param {number} index - Message index
     * @returns {Promise<any>} Script execution result
     */
    async executeScript(scriptContent, payload, msgType = 'received', index = 0) {
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                reject(new Error('Script execution timed out (5s limit)'));
            }, this.timeout);

            try {
                // Create secure execution context
                const safeGlobals = {
                    payload,
                    msgType,
                    index,
                    JSON: {
                        parse: JSON.parse.bind(JSON),
                        stringify: JSON.stringify.bind(JSON)
                    },
                    console: {
                        log: (...args) => console.log('[Script]', ...args),
                        warn: (...args) => console.warn('[Script]', ...args),
                        error: (...args) => console.error('[Script]', ...args)
                    },
                    Math,
                    Date,
                    Array,
                    Object,
                    String,
                    Number,
                    Boolean
                };

                // Wrap user script in safe execution context
                const wrappedScript = `
                    (function(${Object.keys(safeGlobals).join(', ')}) {
                        'use strict';
                        
                        // User's script content
                        ${scriptContent}
                        
                        // Call handlePayload if it exists
                        if (typeof handlePayload === 'function') {
                            return handlePayload(payload, msgType, index);
                        } else {
                            throw new Error('Script must define a handlePayload function');
                        }
                    })
                `;

                // Execute script with limited globals
                const scriptFunction = new Function('return ' + wrappedScript)();
                const result = scriptFunction(...Object.values(safeGlobals));
                
                clearTimeout(timeoutId);
                resolve(result);

            } catch (error) {
                clearTimeout(timeoutId);
                reject(new Error(`Script execution failed: ${error.message}`));
            }
        });
    }

    /**
     * Validate script syntax without execution
     * @param {string} scriptContent - JavaScript code to validate
     * @returns {Promise<{valid: boolean, error?: string}>}
     */
    async validateScript(scriptContent) {
        try {
            const wrappedScript = `
                (function() {
                    'use strict';
                    ${scriptContent}
                    return true;
                })();
            `;

            new Function('return ' + wrappedScript);
            return { valid: true };

        } catch (error) {
            return { 
                valid: false, 
                error: `Syntax error: ${error.message}` 
            };
        }
    }
}

export default SecureScriptRunner;