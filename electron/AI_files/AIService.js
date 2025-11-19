// AI_files/AIService.js
// Note: Node.js 18+ supports the global fetch API

const AI_PROVIDER = 'Gemini';

class AIService {
    constructor(store, systemLogger, webContents) {
        this.store = store;
        this.systemLogger = systemLogger;
        this.webContents = webContents;

        // Try to load keytar for secure credential storage (optional)
        this.keytar = null;
        (async () => {
            try {
                const mod = await import('keytar');
                this.keytar = mod?.default || mod || null;
            } catch (e) {
                this.keytar = null;
            }
            // If apiKey not set in store, attempt to load from keytar
            try {
                if (!this.apiKey && this.keytar && typeof this.keytar.getPassword === 'function') {
                    const stored = await this.keytar.getPassword('MQTT_View', 'ai:gemini:apiKey');
                    if (stored) {
                        this.apiKey = stored;
                        this.systemLogger('[AI] Loaded API key from keytar');
                    }
                }
            } catch (e) {
                // ignore failures
            }
        })();

    // Base URLs for the AI provider - try v1 then v1beta fallback when needed
    this.baseUrl = 'https://generativelanguage.googleapis.com/v1/';
    this.baseUrlV1beta = 'https://generativelanguage.googleapis.com/v1beta/';

        // Load config from the main application settings namespace
        this.refreshConfig();

        // Try to dynamically load the official SDK if it's installed. This is optional;
        // if the package is not installed the service will fall back to HTTP requests.
        this.ggClient = null;
        (async () => {
            try {
                const mod = await import('@google/genai');
                const GoogleGenAI = mod?.GoogleGenAI || mod?.default || null;
                if (GoogleGenAI) {
                    try {
                        // If constructor accepts apiKey, pass it; otherwise rely on env var fallback
                        this.ggClient = new GoogleGenAI({ apiKey: this.apiKey });
                        this.systemLogger('[AI] Using @google/genai SDK for requests');
                    } catch (e) {
                        // Try no-arg constructor and set env as fallback
                        try {
                            if (this.apiKey) process.env.GEMINI_API_KEY = this.apiKey;
                            this.ggClient = new GoogleGenAI({});
                            this.systemLogger('[AI] Using @google/genai SDK (env-based) for requests');
                        } catch (ee) {
                            this.ggClient = null;
                            this.systemLogger('[AI] Failed to initialize @google/genai SDK: ' + ee.message);
                        }
                    }
                }
            } catch (err) {
                // SDK not installed or failed to load; continue using HTTP fallback
                this.ggClient = null;
                this.systemLogger('[AI] @google/genai SDK not available; falling back to HTTP.');
            }
        })();

        this.systemLogger(`AI Service initialized for ${AI_PROVIDER}. Model: ${this.model}`);
    }

    // Refresh API key/model from the application's settings store
    refreshConfig() {
        try {
            const aiSettings = this.store.get('settings.ai', {});
            this.apiKey = aiSettings.apiKey || null;
            this.model = (aiSettings.model || 'gemini-2.5-flash').toString();
            this.enabled = !!aiSettings.enabled;
        } catch (e) {
            // If settings.ai is not accessible, API key defaults to null (disabled)
            this.apiKey = null;
            this.model = 'gemini-2.5-flash';
            this.enabled = false;
        }

        // Normalize model: allow user to enter either 'models/NAME' or 'NAME'
        try {
            let m = this.model.trim();
            if (m.startsWith('models/')) {
                m = m.replace(/^models\//, '');
            }
            this.model = m;
        } catch (e) {
            // keep as-is if normalization fails
        }

        if (!this.apiKey) {
            this.systemLogger('[AI WARNING] API Key is not set in store. AI suggestions will be disabled.');
        }
        // If SDK client exists, try to keep its key up to date
        try {
            if (this.ggClient) {
                // If the SDK exposes a config or accepts env var, update env as a fallback
                if (this.apiKey) process.env.GEMINI_API_KEY = this.apiKey;
            }
        } catch (e) {
            // ignore
        }
    }
    
    // --- Private API Call Method ---
    
    /**
     * Generic method to call the LLM API using Gemini's structure.
     */
    async _callLLMApi(modelEndpoint, payload) {
        // Ensure up-to-date config
        if (!this.apiKey) {
            // Try to refresh from store once
            this.refreshConfig();
        }
        if (!this.apiKey) {
            throw new Error('AI API Key is not configured.');
        }

        const headers = {
            'Content-Type': 'application/json',
            'X-goog-api-key': this.apiKey
        };

        // If the official SDK client is available, use it first (simpler client API).
        if (this.ggClient) {
            try {
                // Map payload to a simple SDK payload: extract text parts if present
                let contentsArg = null;
                if (payload && Array.isArray(payload.contents)) {
                    // contents may contain objects with parts[].text - join them
                    contentsArg = payload.contents.map(c => {
                        if (c.parts && Array.isArray(c.parts)) return c.parts.map(p => p.text).join('\n');
                        if (typeof c === 'string') return c;
                        return JSON.stringify(c);
                    }).join('\n');
                } else if (typeof payload === 'string') {
                    contentsArg = payload;
                } else {
                    contentsArg = JSON.stringify(payload);
                }

                const modelName = this.model.startsWith('models/') ? this.model : this.model;
                const resp = await this.ggClient.models.generateContent({ model: modelName, contents: contentsArg });
                // SDK may return different shapes; try common ones
                if (resp && (resp.text || resp.output || resp.candidates)) return resp;
                return resp;
            } catch (err) {
                this.systemLogger('[AI SDK Error] ' + (err?.message || String(err)));
                // Fall through to HTTP fallback
            }
        }

        // Try v1 with query param first (existing behavior), then fall back to v1beta with header if needed.
        const endpointPath = `${modelEndpoint}:generateContent`;
        const urlV1 = `${this.baseUrl}${endpointPath}?key=${this.apiKey}`;
        const urlV1beta = `${this.baseUrlV1beta}${endpointPath}`;

        // Helper to attempt a POST and parse JSON, returning {ok, status, json, text}
        const tryPost = async (url, useHeaders = true) => {
            try {
                const resp = await fetch(url, {
                    method: 'POST',
                    headers: useHeaders ? headers : { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const text = await resp.text();
                let json = null;
                try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
                return { ok: resp.ok, status: resp.status, json, text };
            } catch (err) {
                return { ok: false, status: 0, json: null, text: err.message };
            }
        };

        // First try v1 (older path) using query param
        const first = await tryPost(urlV1, false);
        if (first.ok) return first.json;

        // If v1 failed, try v1beta with X-goog-api-key header
        const second = await tryPost(urlV1beta, true);
        if (second.ok) return second.json;

        // Both attempts failed: log and throw combined error
        this.systemLogger(`[AI API Error] v1(${first.status}): ${first.text} | v1beta(${second.status}): ${second.text}`);
        throw new Error(`AI API requests failed. v1: ${first.status}, v1beta: ${second.status}`);
    }
    
    // --- Public Methods (called by ipcMain handlers) ---

    // 2. Suggestion methods now use the API

    async suggestTopic(profileName) {
        // Build a prompt based on the context
        const context = JSON.stringify(this.store.get('mqttConnections', []).find(c => c.name === profileName) || {});
        const systemPrompt = "You are an expert MQTT topic generator. Based on the provided context, suggest only a single, most relevant MQTT topic that a sensor or application would publish to. Respond only with the raw topic string and nothing else.";
        const userPrompt = `MQTT connection context: ${context}`;
        
        const payload = {
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            config: { maxOutputTokens: 50 }
        };

        try {
            const endpoint = `models/${this.model}`;
            const result = await this._callLLMApi(endpoint, payload);
            
            const topic = result.candidates?.[0]?.content?.parts?.[0]?.text?.trim(); 
            if (!topic) throw new Error("Empty response from AI.");
            
            // Basic sanity check to ensure it looks like an MQTT topic
            return topic.includes('/') ? topic : `${profileName}/${topic}`;
            
        } catch (error) {
            this.systemLogger(`[AI Topic Suggestion] Error: ${error.message}`);
            return `${profileName}/fallback_topic`;
        }
    }
    
    async suggestPayload(topic, profileName, historicalDataSample) {
        const payloads = historicalDataSample.map(item => item.payload);
        const systemPrompt = "You are an expert MQTT payload validator and structure generator. Analyze the provided historical payloads and the topic. Respond only with a single, valid, raw JSON object payload structure that fits this topic/data. Do NOT include any surrounding text, markdown, or explanation.";
        const userPrompt = `Topic: '${topic}'. Historical payloads: ${payloads.join(' | ')}`;
        
        const payload = {
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
            config: { maxOutputTokens: 512 }
        };
        
        try {
            const endpoint = `models/${this.model}`;
            const result = await this._callLLMApi(endpoint, payload); 
            
            const payloadString = result.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (!payloadString) throw new Error("Empty response from AI.");
            
            // Attempt to parse the raw JSON response from the LLM
            return JSON.parse(payloadString);
            
        } catch (error) {
            this.systemLogger(`[AI Payload Suggestion] Error: ${error.message}`);
            return { error: `Failed to generate or parse payload for ${topic}` };
        }
    }
    
    // 3. NEW: Conversational Method
    
    /**
     * Handles the conversational chat flow.
     * @param {Array<object>} conversationHistory - [{role: 'user/assistant', content: '...'}]
     * @param {string} userLanguage - User's preferred language (e.g., 'English', 'Hindi', 'Chinese')
     * @returns {Promise<string>} - The assistant's text response.
     */
    async getChatResponse(conversationHistory, userLanguage = 'English') {
        
        const contents = conversationHistory.map(msg => ({
            role: msg.role === 'assistant' ? 'model' : 'user', // Gemini uses 'model' for the AI
            parts: [{ text: msg.content }]
        }));
        
        // Map language names to natural language instructions
        const languageMap = {
            'English': 'English',
            'Hindi': 'Hindi (हिन्दी)',
            'Chinese': 'Chinese (中文)'
        };
        const targetLanguage = languageMap[userLanguage] || 'English';
        
        const systemPrompt = `You are the MQTT View Copilot. Help with MQTT configuration, troubleshooting, and best practices.

IMPORTANT: If the user asks for JavaScript code for "script tab", "analytics", "processing data", or mentions generating code for their application, you MUST respond with ONLY this exact pattern:

\`\`\`javascript
function handlePayload(payload, msgType, index) {
    // Parse the payload parameter (it contains the raw message)
    const match = payload.match(/your-regex-here/);
    if (match) {
        return {
            // Return extracted data as object properties
        };
    }
    return { error: "Parse failed" };
}

execute(handlePayload);
\`\`\`

CRITICAL: 
- Function MUST be named "handlePayload" (never extractData, extractSensorData, processData, etc.)
- MUST end with "execute(handlePayload);"
- Return object directly (NEVER JSON.stringify)
- NO example usage code
- NO console.log
- NO variable declarations outside the function
- ONLY the function definition and execute call

Respond in ${targetLanguage}.`;

        const payload = {
            contents: contents,
            systemInstruction: { parts: [{ text: systemPrompt }] }
        };
        
        const endpoint = `models/${this.model}`; // Use the correct model endpoint

        try {
            const result = await this._callLLMApi(endpoint, payload);
            
            return result.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 
                   "I received a response, but it was empty. Please try again.";
                   
        } catch (error) {
            this.systemLogger(`[AI Chat] Error: ${error.message}`);
            return "Sorry, I can't connect to the AI service right now. Please check your API key and connection.";
        }
    }

    // ... (shutdown method remains the same if no long-running process) ...
}


export default AIService;
