// Serial_files/Serial_Service.js
import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';
import Store from 'electron-store'; // Import electron-store

// Default store used if main passes none
const defaultStore = new Store();

class SerialService {
    constructor(webContents, mqttService, storeParam, systemLogger) {
        this.webContents = webContents;
        this.mqttService = mqttService;
        this.systemLogger = systemLogger || (() => {});
        this.store = storeParam || defaultStore;
        this.activePort = null;
        this.parser = null;

        // Load initial config from store or set defaults
        this.currentConfig = this.store.get('serialPortConfig', {
            path: '',
            baudRate: 115200,
            dataBits: 8,
            stopBits: 1,
            parity: 'none',
            parserType: 'readline',
            delimiter: '\n',
            mqttBridgeEnabled: false,
            mqttBridgeTopic: '',
            mqttBridgeProfileName: '', // ⭐ ADDED: Store the profile name for bridging
            mqttQos: 0,
            mqttRetain: false,
        });

        // Initialize MQTT bridge config based on loaded config
        this.mqttBridgeConfig = {
            enabled: this.currentConfig.mqttBridgeEnabled,
            topic: this.currentConfig.mqttBridgeTopic,
            profileName: this.currentConfig.mqttBridgeProfileName, // ⭐ ADDED
            qos: this.currentConfig.mqttQos,
            retain: this.currentConfig.mqttRetain,
        };

        // Reopen port if it was open on last exit
        if (this.currentConfig.isOpen && this.currentConfig.path) {
            this.openPort(this.currentConfig);
        }
    }

    /**
     * Sends serial data to the renderer process.
     * @param {string} data - The data string to send.
     */
    sendSerialDataToRenderer(data) {
        if (this.webContents && !this.webContents.isDestroyed()) {
            this.webContents.send('serial-data', data);
        }
    }

    /**
     * Sends serial error to the renderer process.
     * @param {Error} error - The error object.
     */
    sendSerialErrorToRenderer(error) {
        if (this.webContents && !this.webContents.isDestroyed()) {
            this.webContents.send('serial-error', { message: error.message, stack: error.stack });
        }
    }

    /**
     * Sends serial status change to the renderer process.
     * @param {string} status - 'open' or 'close'.
     * @param {string} message - A descriptive message.
     * @param {string} [path] - The path of the port.
     */
    sendSerialStatusToRenderer(status, message, path = '') {
        if (this.webContents && !this.webContents.isDestroyed()) {
            this.webContents.send('serial-status-change', status, message, path);
        }
    }

    /**
     * Lists available serial ports.
     * @returns {Promise<Array<Object>>} A promise that resolves with a list of serial ports.
     */
    async listPorts() {
        try {
            const ports = await SerialPort.list();
            return ports;
        } catch (error) {
            console.error('SerialService: Error listing serial ports:', error);
            try {
                this.systemLogger('Serial', 'error', 'Failed to list serial ports', error.message);
            } catch (e) {
                // ignore logger failures
            }
            throw new Error(`Failed to list serial ports: ${error.message}`);
        }
    }

    /**
     * Opens a serial port.
     * @param {Object} options - Serial port configuration options.
     */
    async openPort(options) {
        // Close existing port if open
        if (this.activePort && this.activePort.isOpen) {
            await this.closePort();
        }

    this.currentConfig = { ...this.currentConfig, ...options, isOpen: true };
    this.saveLastConfig(this.currentConfig); // Save the new config immediately

        try {
            this.activePort = new SerialPort({
                path: options.path,
                baudRate: Number(options.baudRate),
                dataBits: Number(options.dataBits),
                stopBits: Number(options.stopBits),
                parity: options.parity,
            }, (err) => {
                if (err) {
                    console.error(`SerialService: Error opening serial port ${options.path}:`, err.message);
                    this.sendSerialErrorToRenderer(err);
                    try {
                        this.systemLogger(options.path || 'Serial', 'error', `Error opening serial port ${options.path}`, err.message);
                    } catch (e) {}
                    this.activePort = null;
                    this.currentConfig.isOpen = false;
                    this.saveLastConfig(this.currentConfig);
                    return;
                }
            });

            // Set up parser based on config
            if (options.parser === 'readline') {
                this.parser = this.activePort.pipe(new ReadlineParser({ delimiter: options.delimiter || '\n' }));
            } else if (options.parser === 'raw') {
                this.parser = this.activePort; // No specific parser, raw data
            } else if (options.parser === 'delimiter') {
                this.parser = this.activePort.pipe(new ReadlineParser({ delimiter: options.delimiter }));
            }

            this.parser.on('data', data => {
                const dataString = data.toString().trim();
                this.sendSerialDataToRenderer(dataString);

                // MQTT Bridging: Publish serial data to MQTT if enabled
                const { enabled, topic, profileName, qos, retain } = this.mqttBridgeConfig;

                if (enabled && topic && profileName && this.mqttService) {
                    // Check for MQTT client connection status
                    if (this.mqttService.isConnected(profileName)) {
                        this.mqttService.publish(
                            profileName,
                            topic,
                            dataString,
                            qos,
                            retain
                        );
                        try { this.systemLogger(profileName, 'info', `Bridged serial data to MQTT topic ${topic}`,''); } catch(e){}
                    } else {
                        try { this.systemLogger(profileName, 'warning', `MQTT bridge configured but client not connected for profile ${profileName}`, `topic:${topic}`); } catch(e){}
                    }
                } else if (enabled && (!topic || !profileName)) {
                    try { this.systemLogger('Serial', 'warning', 'MQTT Bridging enabled but topic or profile name is missing in config', ''); } catch(e){}
                }
            });

            this.activePort.on('error', err => {
                console.error(`SerialService: Serial Port Error on ${options.path}:`, err.message);
                this.sendSerialErrorToRenderer(err);
                try { this.systemLogger(options.path || 'Serial', 'error', `Serial port error on ${options.path}`, err.message); } catch(e){}
                this.currentConfig.isOpen = false;
                this.saveLastConfig(this.currentConfig);
                // Attempt to close gracefully on error
                if (this.activePort && this.activePort.isOpen) {
                    this.activePort.close((closeErr) => {
                        if (closeErr) console.error('SerialService: Error closing port after error:', closeErr);
                        this.sendSerialStatusToRenderer('close', `Port ${options.path} closed due to error.`);
                    });
                }
                this.activePort = null;
                this.parser = null;
            });

            this.activePort.on('close', () => {
                this.sendSerialStatusToRenderer('close', `Port ${options.path} closed.`, options.path);
                this.currentConfig.isOpen = false;
                this.saveLastConfig(this.currentConfig);
                this.activePort = null;
                this.parser = null;
            });

            this.activePort.on('open', () => {
                this.sendSerialStatusToRenderer('open', `Port ${options.path} opened.`, options.path);
                try { this.systemLogger(options.path || 'Serial', 'info', `Serial port opened ${options.path}`, ''); } catch(e){}
                this.currentConfig.isOpen = true; // Ensure state is consistent
                this.saveLastConfig(this.currentConfig);
            });

        } catch (err) {
            console.error('SerialService: Failed to create SerialPort instance:', err.message);
            this.sendSerialErrorToRenderer(err);
            try { this.systemLogger(options.path || 'Serial', 'error', 'Failed to create SerialPort instance', err.message); } catch(e){}
            this.currentConfig.isOpen = false;
            this.saveLastConfig(this.currentConfig);
        }
    }

    /**
     * Closes the currently open serial port.
     * @returns {Promise<void>} A promise that resolves when the port is closed.
     */
    async closePort() {
        return new Promise((resolve, reject) => {
            if (this.activePort && this.activePort.isOpen) {
                this.activePort.close((err) => {
                    if (err) {
                        console.error('SerialService: Error closing serial port:', err.message);
                        this.sendSerialErrorToRenderer(err);
                        try { this.systemLogger(this.activePort.path || 'Serial', 'error', 'Error closing serial port', err.message); } catch(e){}
                        reject(err);
                    } else {
                        this.sendSerialStatusToRenderer('close', `Port ${this.currentConfig.path} closed.`, this.currentConfig.path);
                        this.currentConfig.isOpen = false;
                        this.saveLastConfig(this.currentConfig);
                        this.activePort = null;
                        this.parser = null;
                        resolve();
                    }
                });
            } else {
                this.currentConfig.isOpen = false; // Ensure state is correct even if not open
                this.saveLastConfig(this.currentConfig);
                resolve();
            }
        });
    }

    /**
     * Writes data to the currently open serial port.
     * @param {string} data - The data string to write.
     * @returns {Promise<void>} A promise that resolves when data is written.
     */
    async writeToPort(data) {
        return new Promise((resolve, reject) => {
            if (this.activePort && this.activePort.isOpen) {
                this.activePort.write(data, (err) => {
                    if (err) {
                        console.error('SerialService: Error writing to serial port:', err.message);
                        this.sendSerialErrorToRenderer(err);
                        reject(new Error(`Failed to write to serial port: ${err.message}`));
                    } else {
                        console.log('SerialService: Data written to serial port:', data);
                        resolve();
                    }
                });
            } else {
                reject(new Error('Serial port is not open.'));
            }
        });
    }

    /**
     * Gets the current status of the serial port.
     * @returns {Object} Current status and configuration.
     */
    getCurrentPortStatus() {
        const status = {
            isOpen: this.activePort ? this.activePort.isOpen : false,
            path: this.activePort ? this.activePort.path : '',
            baudRate: this.currentConfig.baudRate,
            dataBits: this.currentConfig.dataBits,
            stopBits: this.currentConfig.stopBits,
            parity: this.currentConfig.parity,
            parser: this.currentConfig.parserType,
            delimiter: this.currentConfig.delimiter,
            mqttBridgeEnabled: this.mqttBridgeConfig.enabled,
            mqttBridgeTopic: this.mqttBridgeConfig.topic,
            mqttBridgeProfileName: this.mqttBridgeConfig.profileName, // ⭐ ADDED
            mqttQos: this.mqttBridgeConfig.qos,
            mqttRetain: this.mqttBridgeConfig.retain,
        };
        return status;
    }

    /**
     * Sets the MQTT bridging configuration.
     * @param {Object} config - MQTT bridge configuration.
     * @param {string} config.enabled - Whether bridging is enabled.
     * @param {string} config.topic - The MQTT topic to publish to.
     * @param {string} config.profileName - The MQTT profile name associated with the topic. ⭐ ADDED
     * @param {number} config.qos - QoS level.
     * @param {boolean} config.retain - Retain flag.
     */
    setMqttBridgeConfig(config) {
        this.mqttBridgeConfig = { ...this.mqttBridgeConfig, ...config };
        // Also update the main currentConfig to persist this
        this.currentConfig = {
            ...this.currentConfig,
            mqttBridgeEnabled: config.enabled,
            mqttBridgeTopic: config.topic,
            mqttBridgeProfileName: config.profileName, // ⭐ ADDED
            mqttQos: config.qos,
            mqttRetain: config.retain,
        };
        this.saveLastConfig(this.currentConfig);
    }

    /**
     * Saves the last used serial port configuration to Electron Store.
     * This method is now part of SerialService.
     * @param {Object} config - The configuration object to save.
     */
    saveLastConfig(config) {
        this.store.set('serialPortConfig', config);
    }

    /**
     * Retrieves the last used serial port configuration from Electron Store.
     * This method is now part of SerialService.
     * @returns {Object} The last saved configuration.
     */
    getLastConfig() {
        return this.store.get('serialPortConfig', {
            path: '',
            baudRate: 115200,
            dataBits: 8,
            stopBits: 1,
            parity: 'none',
            parserType: 'readline',
            delimiter: '\n',
            mqttBridgeEnabled: false,
            mqttBridgeTopic: '',
            mqttBridgeProfileName: '', // ⭐ ADDED
            mqttQos: 0,
            mqttRetain: false,
            isOpen: false, // Ensure isOpen is part of the default
        });
    }
}

export default SerialService;
