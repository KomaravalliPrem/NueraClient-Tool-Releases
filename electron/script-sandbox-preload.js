// script-sandbox-preload.js
// Security: This file executes user-provided scripts in a sandboxed environment
const { contextBridge, ipcRenderer } = require('electron');

console.log('--- script-sandbox-preload.js is loading ---');

// Expose a minimal API for the script sandbox window to communicate back to main
contextBridge.exposeInMainWorld('scriptSandboxApi', {
    sendResult: (result) => ipcRenderer.send('script-sandbox-result', result), // For Script tab's test button
    sendError: (error) => ipcRenderer.send('script-sandbox-error', error),     // For Script tab's test button
});

let userHandlePayloadFunction = null; // Store the user's script function

// Define a global 'execute' function that the user's script will call
// This function captures the user's handlePayload function
// It must be defined in the global scope where the user's script will run
window.execute = (handler) => {
    if (typeof handler === 'function') {
        userHandlePayloadFunction = handler;
    } else {
        throw new Error("The 'execute' function must be called with a function (your handlePayload).");
    }
};

// ⭐ NEW: Listen for script execution commands from the main process specifically for the Script tab's test button
ipcRenderer.on('execute-user-script-for-analytics', async (event, { scriptContent, payload, msgType, index }) => {
    console.log('script-sandbox-preload.js: Received script to execute (from Script tab).');
    await executeScriptAndSendResult(scriptContent, payload, msgType, index, 'sandbox-script-result', 'sandbox-script-error');
});

// ⭐ NEW: Listen for script execution commands from the main process specifically for Analytics processing
ipcRenderer.on('execute-analytics-script', async (event, { scriptContent, payload, msgType, index }) => {
    console.log('script-sandbox-preload.js: Received script to execute (for Analytics).');
    await executeScriptAndSendResult(scriptContent, payload, msgType, index, 'analytics-script-result', 'analytics-script-error');
});

// ⭐ NEW: Listen for generic script execution (used by executeScriptInSandbox in main.js)
ipcRenderer.on('execute-script', async (event, { scriptContent, payload, msgType, index }) => {
    console.log('script-sandbox-preload.js: Received generic script to execute.');
    await executeScriptAndSendResult(scriptContent, payload, msgType, index, 'sandbox-script-result', 'sandbox-script-error');
});


// ⭐ NEW: Helper function to encapsulate script execution logic
async function executeScriptAndSendResult(scriptContent, payload, msgType, index, successChannel, errorChannel) {
    try {
        // Reset userHandlePayloadFunction for each run to avoid stale references
        userHandlePayloadFunction = null; 

        // Security: Validate script content before execution
        if (!scriptContent || typeof scriptContent !== 'string') {
            throw new Error('Invalid script content');
        }
        
        // Sanitize script content - remove dangerous patterns
        const dangerousPatterns = [
            /require\s*\(/gi,
            /import\s+/gi,
            /process\./gi,
            /__dirname/gi,
            /__filename/gi,
            /child_process/gi,
            /fs\./gi
        ];
        
        for (const pattern of dangerousPatterns) {
            if (pattern.test(scriptContent)) {
                throw new Error('Script contains forbidden operations');
            }
        }
        
        // Execute the user's script in sandboxed context
        // Note: eval is used here intentionally for script execution in isolated sandbox
        // eslint-disable-next-line no-eval
        eval(scriptContent); 

        // After evaluating the script, check if userHandlePayloadFunction was set
        if (typeof userHandlePayloadFunction === 'function') {
            // Call the user's handlePayload function with the provided data
            const result = await Promise.resolve(userHandlePayloadFunction(payload, msgType, index));
            console.log(`script-sandbox-preload.js: Script executed, result for channel ${successChannel}:`, result);
            ipcRenderer.send(successChannel, result);
        } else {
            const errorMessage = "Script did not define or properly expose 'handlePayload' via 'execute(handlePayload)'. Ensure your script calls 'execute(handlePayload);' at the end.";
            console.error(`script-sandbox-preload.js: Script execution failed for channel ${errorChannel}:`, errorMessage);
            ipcRenderer.send(errorChannel, errorMessage);
        }
    } catch (error) {
        let errorMessage = `Script execution error: ${error.message}`;
        if (error.stack) {
            errorMessage += `\n${error.stack}`;
        }
        console.error(`script-sandbox-preload.js: Script execution failed for channel ${errorChannel}:`, error);
        ipcRenderer.send(errorChannel, errorMessage);
    } finally {
        // Clean up the global 'execute' function to prevent leakage between runs
        // Note: window.execute is defined once globally, but userHandlePayloadFunction is reset.
        // If you want to strictly re-eval 'window.execute' each time, you'd need to uncomment:
        // delete window.execute;
        // However, defining it once is generally fine for this pattern.
        userHandlePayloadFunction = null; // Clear reference
    }
}

console.log('--- script-sandbox-preload.js finished loading ---');
