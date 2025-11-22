// src/pages/Iot_devices.jsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { doToast } from "../utils/toastHelper";
import { useLanguage } from '../contexts/LanguageContext';
import logger from '../utils/logger';
import styled from 'styled-components';
import { RefreshCcw } from 'lucide-react';

// Styled Components (These remain as per your preferred alignment)
const PageContainer = styled.div`
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: calc(100vh - 60px);
  overflow-y: auto;
  background: linear-gradient(to br, #ffffff, #fdf6f9);
  
  .dark & {
    background: linear-gradient(to br, #0f172a, #1e293b);
  }
`;

const Section = styled.div`
  background-color: rgba(255, 255, 255, 0.9);
  padding: 20px;
  border-radius: 12px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(229, 231, 235, 1);
  
  .dark & {
    background-color: rgba(30, 41, 59, 0.9);
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3);
    border-color: rgba(51, 65, 85, 1);
  }
`;

const SectionHeader = styled.h2`
  margin-top: 0;
  margin-bottom: 15px;
  color: #333;
  font-size: 1.5em;
  
  .dark & {
    color: #f1f5f9;
  }
`;

const FormRow = styled.div`
  display: flex;
  gap: 15px;
  margin-bottom: 10px;
  align-items: center;
  flex-wrap: wrap;
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 150px;
`;

const Label = styled.label`
  margin-bottom: 5px;
  font-weight: bold;
  color: #555;
  
  .dark & {
    color: #cbd5e1;
  }
`;

const Select = styled.select`
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1em;
  background-color: #fff;
  color: #333;
  &:focus {
    border-color: #8B5CF6;
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.5);
    outline: none;
  }
  
  .dark & {
    background-color: #334155;
    color: #f1f5f9;
    border-color: #475569;
    
    &:focus {
      border-color: #8b5cf6;
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.5);
    }
  }
`;

const Input = styled.input`
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1em;
  background-color: #fff;
  color: #333;
  &:focus {
    border-color: #8B5CF6;
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.5);
    outline: none;
  }
  
  .dark & {
    background-color: #334155;
    color: #f1f5f9;
    border-color: #475569;
    
    &:focus {
      border-color: #8b5cf6;
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.5);
    }
    
    &::placeholder {
      color: #64748b;
    }
  }
`;

const Button = styled.button`
  padding: 10px 15px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1em;
  font-weight: bold;
  transition: background-color 0.2s;

  &:disabled {
    background-color: #cccccc;
    cursor: not-allowed;
  }
`;

const PrimaryButton = styled(Button)`
  background-color: #8B5CF6;
  color: white;

  &:hover:not(:disabled) {
    background-color: #7C3AED;
  }
`;

const DangerButton = styled(Button)`
  background-color: #dc3545;
  color: white;

  &:hover:not(:disabled) {
    background-color: #c82333;
  }
`;

const DataDisplay = styled.div`
  background-color: #1e1e1e;
  color: #e0e0e0;
  padding: 15px;
  border-radius: 4px;
  height: 250px;
  overflow-y: auto;
  font-family: 'Consolas', 'Monaco', monospace;
  white-space: pre-wrap;
  word-break: break-all;
  margin-top: 15px;
  font-size: 0.9em;
  
  .dark & {
    background-color: #0f172a;
    border: 1px solid #334155;
  }
`;

const LogEntry = styled.div`
  margin-bottom: 5px;
  line-height: 1.2;
`;

const LogError = styled(LogEntry)`
  color: #ef4444;
`;

const LogInfo = styled(LogEntry)`
  color: #60a5fa;
`;

const ToggleSwitchContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
`;

const ToggleSwitch = styled.label`
  position: relative;
  display: inline-block;
  width: 40px;
  height: 24px;

  input {
    opacity: 0;
    width: 0;
    height: 0;
  }

  span {
    position: absolute;
    cursor: pointer;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: #ccc;
    -webkit-transition: .4s;
    transition: .4s;
    border-radius: 34px;

    &:before {
      position: absolute;
      content: "";
      height: 16px;
      width: 16px;
      left: 4px;
      bottom: 4px;
      background-color: white;
      -webkit-transition: .4s;
      transition: .4s;
      border-radius: 50%;
    }
  }

  input:checked + span {
    background-color: #8B5CF6;
  }

  input:focus + span {
    box-shadow: 0 0 1px #8B5CF6;
  }

  input:checked + span:before {
    -webkit-transform: translateX(16px);
    -ms-transform: translateX(16px);
    transform: translateX(16px);
  }
`;

const IconButton = styled(Button)`
  background-color: transparent;
  color: #555;
  padding: 8px;
  &:hover:not(:disabled) {
    background-color: #eee;
    color: #8B5CF6;
  }
`;


const Iot_devices = () => {
  const { t } = useLanguage();
  const [ports, setPorts] = useState([]);
  const [selectedPortPath, setSelectedPortPath] = useState('');
  const [baudRate, setBaudRate] = useState(115200);
  const [dataBits, setDataBits] = useState(8);
  const [stopBits, setStopBits] = useState(1);
  const [parity, setParity] = useState('none');
  const [parserType, setParserType] = useState('readline');
  const [delimiter, setDelimiter] = useState('\n');

  const [isPortOpen, setIsPortOpen] = useState(false);
  const [receivedDataLog, setReceivedDataLog] = useState([]);
  const [dataToSend, setDataToSend] = useState('');

  const [mqttBridgeEnabled, setMqttBridgeEnabled] = useState(false);
  const [mqttBridgeTopic, setMqttBridgeTopic] = useState('');
  const [mqttBridgeProfileName, setMqttBridgeProfileName] = useState(''); // ⭐ ADDED state for profile name
  const [mqttQos, setMqttQos] = useState(0);
  const [mqttRetain, setMqttRetain] = useState(false);

  const [isApiReady, setIsApiReady] = useState(false);
  const [savedSubscriptions, setSavedSubscriptions] = useState([]);

  const receivedDataRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    if (receivedDataRef.current) {
      receivedDataRef.current.scrollTop = receivedDataRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    logger.log("Iot_devices: Checking window.api readiness...");
    if (window.api) {
      logger.log("Iot_devices: window.api IS available. Setting isApiReady to true.");
      setIsApiReady(true);
    } else {
      logger.log("Iot_devices: window.api NOT yet available.");
    }
  }, []);

  const fetchPorts = useCallback(async () => {
    if (!isApiReady) {
      logger.warn("Iot_devices: Skipping fetchPorts, API not ready.");
      return;
    }
    try {
      logger.log('Frontend: Requesting serial-list-ports...');
      const portList = await window.api.listSerialPorts();
      setPorts(portList);
      if (portList.length > 0 && (!selectedPortPath || !portList.some(p => p.path === selectedPortPath))) {
        setSelectedPortPath(portList[0].path);
      }
    } catch (error) {
      console.error('Failed to list serial ports:', error);
      doToast.t.error('failedToListSerialPorts', { error: error.message });
    }
  }, [isApiReady, selectedPortPath]);

  const loadSubscriptions = useCallback(async () => {
    if (!isApiReady || !window.api || !window.api.getPersistedSubscriptions) {
      logger.warn("Iot_devices: API not ready for loading subscriptions.");
      return;
    }
    try {
      const subs = await window.api.getPersistedSubscriptions();
      setSavedSubscriptions(subs || []);
      logger.log("Iot_devices: Loaded persisted subscriptions for topic selection:", subs);
    } catch (error) {
      console.error("Iot_devices: Error loading subscriptions:", error);
      doToast.t.error('failedToLoadSubscriberTopics');
    }
  }, [isApiReady]);


  const getInitialSerialStatus = useCallback(async () => {
    if (!isApiReady) {
      logger.warn("Iot_devices: Skipping getInitialSerialStatus, API not ready.");
      return;
    }
    try {
      logger.log('Frontend: Requesting initial serial port status...');
      const status = await window.api.getSerialPortStatus();
      logger.log('Frontend: Initial serial status received:', status);

      setIsPortOpen(status.isOpen);

      if (status.isOpen) {
        setSelectedPortPath(status.path);
        setBaudRate(status.baudRate);
        setDataBits(status.dataBits);
        setStopBits(status.stopBits);
        setParity(status.parity);
        setParserType(status.parser);
        setDelimiter(status.delimiter || '\n');
        doToast.t.info('serialPortCurrentlyOpen', { port: status.path });
      }

      setMqttBridgeEnabled(status.mqttBridgeEnabled || false);
      setMqttBridgeTopic(status.mqttBridgeTopic || '');
      setMqttBridgeProfileName(status.mqttBridgeProfileName || ''); // ⭐ ADDED
      setMqttQos(status.mqttQos || 0);
      setMqttRetain(status.mqttRetain || false);

    } catch (error) {
      console.error('Failed to get initial serial port status:', error);
    }
  }, [isApiReady]);

  useEffect(() => {
    logger.log("Iot_devices: Main useEffect triggered. isApiReady:", isApiReady);
    if (isApiReady) {
      // Initialize all data and status from the main process
      const initializeAllData = async () => {
        await getInitialSerialStatus(); // Get current port status and config
        await fetchPorts(); // Fetch available ports
        await loadSubscriptions(); // Load MQTT subscriptions
      };
      initializeAllData(); // Call the async function immediately

      // Set up listeners for continuous updates from the main process
      const cleanupData = window.api.onSerialData((data) => {
        const timestamp = new Date().toLocaleTimeString();
        setReceivedDataLog(prev => {
          const newLog = [...prev, { type: 'data', message: data, timestamp }];
          return newLog.slice(-500); // Keep log size manageable
        });
        scrollToBottom();
      });

      const cleanupError = window.api.onSerialError((error) => {
        console.error('Serial Error:', error);
        const timestamp = new Date().toLocaleTimeString();
        setReceivedDataLog(prev => [...prev, { type: 'error', message: `ERROR: ${error.message}`, timestamp }]);
        doToast.t.error('serialPortError', { error: error.message });
        scrollToBottom();
        setIsPortOpen(false); // Update UI state if port errors out
      });

      const cleanupStatus = window.api.onSerialStatusChange((status, message, path) => {
        logger.log('Serial Status:', status, message);
        const timestamp = new Date().toLocaleTimeString();
        setReceivedDataLog(prev => [...prev, { type: 'info', message: `STATUS: ${message}`, timestamp }]);
        doToast.t.info('serialPortStatus', { message });
        setIsPortOpen(status === 'open'); // Update UI state based on main process status
        if (status === 'open' && path && path !== selectedPortPath) {
          setSelectedPortPath(path); // Update selected port if main process reports a different open port
        }
        scrollToBottom();
      });

      // Cleanup function for useEffect
      return () => {
        logger.log("Iot_devices: Cleaning up serial port listeners.");
        cleanupData();
        cleanupError();
        cleanupStatus();
      };
    } else {
      logger.log("Iot_devices: Deferring initial data load and listener setup until API is ready.");
    }
  }, [isApiReady, fetchPorts, getInitialSerialStatus, loadSubscriptions, scrollToBottom]);

  // Effect to save configuration and update MQTT bridge in main process
  useEffect(() => {
    if (!isApiReady || !selectedPortPath) {
      return;
    }
    const timer = setTimeout(() => {
      const configToSave = {
        path: selectedPortPath,
        baudRate: baudRate,
        dataBits: dataBits,
        stopBits: stopBits,
        parity: parity,
        parserType: parserType,
        delimiter: delimiter,
        mqttBridgeEnabled: mqttBridgeEnabled,
        mqttBridgeTopic: mqttBridgeTopic,
        mqttBridgeProfileName: mqttBridgeProfileName,
        mqttQos: mqttQos,
        mqttRetain: mqttRetain,
      };
      // Log the configToSave object
      logger.log('Iot_devices.jsx: configToSave object:', JSON.stringify(configToSave, null, 2));
      // Save config to main process store
      window.api.saveLastSerialConfig(configToSave);
      logger.log('Frontend: Saving serial config to store.');

      // Send MQTT bridge config to main process to manage background bridging
      const bridgeConfigToSend = { // Create a separate object for clarity
        enabled: mqttBridgeEnabled,
        topic: mqttBridgeTopic,
        profileName: mqttBridgeProfileName, // ⭐ ADDED to serialSetMqttBridgeConfig
        qos: mqttQos,
        retain: mqttRetain
      };
      logger.log('Iot_devices.jsx: Sending MQTT bridge config to main process:', JSON.stringify(bridgeConfigToSend, null, 2)); // ⭐ NEW DEBUG LOG

      window.api.serialSetMqttBridgeConfig(bridgeConfigToSend);
      logger.log('Frontend: Sending MQTT bridge config to SerialService in main process.');

    }, 500); // Debounce to prevent excessive IPC calls

    return () => clearTimeout(timer);
  }, [selectedPortPath, baudRate, dataBits, stopBits, parity, parserType, delimiter, mqttBridgeEnabled, mqttBridgeTopic, mqttBridgeProfileName, mqttQos, mqttRetain, isApiReady, isPortOpen]); // ⭐ ADDED mqttBridgeProfileName to dependencies

  const handleConnect = async () => {
    if (!isApiReady) {
      doToast.t.error('electronApiNotAvailable');
      return;
    }
    if (!selectedPortPath || !baudRate) {
      doToast.t.error('selectPortAndBaudRate');
      return;
    }
    try {
      // IPC call to main process to open serial port
      await window.api.openSerialPort({
        path: selectedPortPath,
        baudRate: Number(baudRate),
        dataBits: Number(dataBits),
        stopBits: Number(stopBits),
        parity,
        parser: parserType,
        delimiter: parserType !== 'raw' ? delimiter : undefined
      });
      doToast.t.success('attemptingToOpenPort', { port: selectedPortPath });
      // State will be updated by 'serial-status-change' listener from main process
    } catch (error) {
      console.error('Error opening serial port:', error);
      doToast.t.error('failedToOpenPort', { error: error.message });
    }
  };

  const handleDisconnect = async () => {
    if (!isApiReady) {
      doToast.t.error('electronApiNotAvailable');
      return;
    }
    try {
      // IPC call to main process to close serial port
      await window.api.closeSerialPort();
      doToast.t.info('attemptingToClosePort', { port: selectedPortPath });
      // State will be updated by 'serial-status-change' listener from main process
    } catch (error) {
      console.error('Error closing serial port:', error);
      doToast.t.error('failedToClosePort', { error: error.message });
    }
  };

  const handleSendData = async () => {
    if (!isApiReady) {
      doToast.t.error('electronApiNotAvailable');
      return;
    }
    if (!isPortOpen) {
      doToast.t.warning('serialPortNotOpen');
      return;
    }
    if (!dataToSend.trim()) {
      doToast.t.warning('pleaseEnterDataToSend');
      return;
    }
    try {
      // IPC call to main process to write data
      await window.api.writeToSerialPort(dataToSend);
      const timestamp = new Date().toLocaleTimeString();
      setReceivedDataLog(prev => [...prev, { type: 'sent', message: `SENT: ${dataToSend}`, timestamp }]);
      scrollToBottom();
      setDataToSend('');
      doToast.t.success('dataSentSuccessfully');
    } catch (error) {
      console.error('Error sending data:', error);
      doToast.t.error('failedToSendData', { error: error.message });
    }
  };

  const clearLog = () => {
    setReceivedDataLog([]);
  };

  // Helper function to get a short port name (e.g., COM5)
  const getShortPortName = (port) => {
    // Try to find COMx in the path
    const comMatch = port.path.match(/(COM\d+)/i);
    if (comMatch && comMatch[1]) {
      return comMatch[1].toUpperCase();
    }
    // If not found in path, try friendlyName
    const friendlyComMatch = port.friendlyName?.match(/(COM\d+)/i);
    if (friendlyComMatch && friendlyComMatch[1]) {
      return friendlyComMatch[1].toUpperCase();
    }
    // Fallback to friendlyName or path (as a last resort, though less ideal for display)
    return port.friendlyName || port.path;
  };

  // ⭐ NEW: Handler for MQTT Bridge Topic selection change
  const handleMqttBridgeTopicChange = (e) => {
    const selectedValue = e.target.value;
    setMqttBridgeTopic(selectedValue);

    // Extract profile name from the selected value
    const selectedSub = savedSubscriptions.find(sub => sub.topic === selectedValue);
    if (selectedSub) {
      logger.log(`Iot_devices.jsx: Topic selected: "${selectedValue}", Extracted Profile Name: "${selectedSub.profileName}"`); // ⭐ NEW DEBUG LOG
      setMqttBridgeProfileName(selectedSub.profileName);
    } else {
      logger.warn(`Iot_devices.jsx: No matching subscription found for topic: "${selectedValue}". Setting profile name to empty.`); // ⭐ NEW DEBUG LOG
      setMqttBridgeProfileName(''); // Clear if no matching subscription
    }
  };


  return (
    <PageContainer>
      <Section>
        <SectionHeader>{t('comPortSettings')}</SectionHeader>
        <FormRow>
          <FormGroup style={{ flex: '1.5', minWidth: '200px' }}>
            <Label htmlFor="port-select">{t('port')}:</Label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <IconButton onClick={fetchPorts} disabled={isPortOpen || !isApiReady} title={t('refreshPorts')}>
                <RefreshCcw size={20} />
              </IconButton>
              <Select
                id="port-select"
                value={selectedPortPath}
                onChange={(e) => setSelectedPortPath(e.target.value)}
                disabled={isPortOpen || !isApiReady}
                style={{ flexGrow: 1 }}
              >
                {ports.length > 0 ? (
                  ports.map((port) => (
                    <option key={port.path} value={port.path}>
                      {getShortPortName(port)}
                    </option>
                  ))
                ) : (
                  <option value="">{t('noPortsFound')}</option>
                )}
              </Select>
            </div>
          </FormGroup>
          <FormGroup style={{ flex: '1', minWidth: '100px' }}>
            <Label htmlFor="baud-rate">{t('baudRate')}:</Label>
            <Input
              id="baud-rate"
              type="number"
              value={baudRate}
              onChange={(e) => setBaudRate(Number(e.target.value))}
              disabled={isPortOpen || !isApiReady}
            />
          </FormGroup>
          <FormGroup>
            <Label htmlFor="data-bits">{t('dataBits')}:</Label>
            <Select
              id="data-bits"
              value={dataBits}
              onChange={(e) => setDataBits(Number(e.target.value))}
              disabled={isPortOpen || !isApiReady}
            >
              {[8, 7, 6, 5].map(bit => <option key={bit} value={bit}>{bit}</option>)}
            </Select>
          </FormGroup>
          <FormGroup>
            <Label htmlFor="stop-bits">{t('stopBits')}:</Label>
            <Select
              id="stop-bits"
              value={stopBits}
              onChange={(e) => setStopBits(Number(e.target.value))}
              disabled={isPortOpen || !isApiReady}
            >
              {[1, 2].map(bit => <option key={bit} value={bit}>{bit}</option>)}
            </Select>
          </FormGroup>
          <FormGroup>
            <Label htmlFor="parity">{t('parity')}:</Label>
            <Select
              id="parity"
              value={parity}
              onChange={(e) => setParity(e.target.value)}
              disabled={isPortOpen || !isApiReady}
            >
              {['none', 'even', 'odd', 'mark', 'space'].map(p => (
                <option key={p} value={p}>{t(`parity_${p}`) || p}</option>
              ))}
            </Select>
          </FormGroup>
        </FormRow>
        <FormRow>
          <FormGroup>
            <Label htmlFor="parser-type">{t('parser')}:</Label>
            <Select
              id="parser-type"
              value={parserType}
              onChange={(e) => setParserType(e.target.value)}
              disabled={isPortOpen || !isApiReady}
            >
              <option value="readline">{t('readlineCRLF')}</option>
              <option value="delimiter">{t('delimiter')}</option>
              <option value="raw">{t('rawBytes')}</option>
            </Select>
          </FormGroup>
          {parserType === 'delimiter' && (
            <FormGroup>
              <Label htmlFor="delimiter">{t('delimiterCharacter')}:</Label>
              <Input
                id="delimiter"
                type="text"
                value={delimiter}
                onChange={(e) => setDelimiter(e.target.value)}
                maxLength={1}
                disabled={isPortOpen || !isApiReady}
              />
            </FormGroup>
          )}
        </FormRow>
        <FormRow style={{ justifyContent: 'flex-start', gap: '15px' }}>
          {!isPortOpen ? (
            <PrimaryButton onClick={handleConnect} disabled={!selectedPortPath || !isApiReady}>
              {t('connect')}
            </PrimaryButton>
          ) : (
            <DangerButton onClick={handleDisconnect} disabled={!isApiReady}>
              {t('disconnect')}
            </DangerButton>
          )}
        </FormRow>
      </Section>

      <Section>
        <SectionHeader>{t('mqttBridgeSettings')}</SectionHeader>
        <ToggleSwitchContainer>
          <Label htmlFor="mqtt-bridge-toggle">{t('enableMqttBridging')}:</Label>
          <ToggleSwitch>
            <input
              type="checkbox"
              id="mqtt-bridge-toggle"
              checked={mqttBridgeEnabled}
              onChange={(e) => setMqttBridgeEnabled(e.target.checked)}
              disabled={!isApiReady}
            />
            <span className="slider round"></span>
          </ToggleSwitch>
        </ToggleSwitchContainer>

        {mqttBridgeEnabled && (
          <>
            <FormRow style={{ alignItems: 'flex-end', gap: '20px' }}>
              <FormGroup style={{ flex: '2', minWidth: '250px' }}>
                <Label htmlFor="mqtt-bridge-topic">{t('publishSerialDataToTopic')}:</Label>
                <Select
                  id="mqtt-bridge-topic"
                  value={mqttBridgeTopic}
                  onChange={handleMqttBridgeTopicChange} // Removed the comment from here
                  disabled={!isApiReady}
                >
                  <option value="">{t('selectTopic')}</option>
                  {savedSubscriptions.length > 0 ? (
                    savedSubscriptions.map((sub, index) => (
                      <option key={`${sub.profileName}-${sub.topic}-${index}`} value={sub.topic}>
                        {sub.topic} ({t('profile')}: {sub.profileName})
                      </option>
                    ))
                  ) : (
                    <option value="" disabled>{t('noSubscriptionsFound')}</option>
                  )}
                </Select>
              </FormGroup>
              <FormGroup style={{ flex: '1', minWidth: '100px' }}>
                <Label htmlFor="mqtt-qos">{t('qos')}:</Label>
                <Select
                  id="mqtt-qos"
                  value={mqttQos}
                  onChange={(e) => setMqttQos(Number(e.target.value))}
                  disabled={!isApiReady}
                >
                  <option value={0}>0</option>
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                </Select>
              </FormGroup>
              <FormGroup style={{ flex: '0.5', minWidth: '80px', alignItems: 'center' }}>
                <Label htmlFor="mqtt-retain">{t('retain')}:</Label>
                <input
                  type="checkbox"
                  id="mqtt-retain"
                  checked={mqttRetain}
                  onChange={(e) => setMqttRetain(e.target.checked)}
                  style={{ width: '20px', height: '20px' }}
                  disabled={!isApiReady}
                />
              </FormGroup>
            </FormRow>
          </>
        )}
      </Section>

      <Section style={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <SectionHeader>{t('dataConsole')}</SectionHeader>
        <FormRow>
          <Input
            type="text"
            value={dataToSend}
            onChange={(e) => setDataToSend(e.target.value)}
            placeholder={t('enterDataToSend')}
            style={{ flexGrow: 1 }}
            disabled={!isPortOpen || !isApiReady}
            onKeyPress={(e) => {
              if (e.key === 'Enter') handleSendData();
            }}
          />
          <PrimaryButton onClick={handleSendData} disabled={!isPortOpen || !dataToSend.trim() || !isApiReady}>
            {t('send')}
          </PrimaryButton>
          <Button onClick={clearLog}>{t('clearLog')}</Button>
        </FormRow>
        <DataDisplay ref={receivedDataRef}>
          {receivedDataLog.map((entry, index) => {
            const EntryComponent = entry.type === 'error' ? LogError : (entry.type === 'info' ? LogInfo : LogEntry);
            return (
              <EntryComponent key={index}>
                <span style={{ color: '#a0a0a0', marginRight: '8px' }}>[{entry.timestamp}]</span>
                {entry.message}
              </EntryComponent>
            );
          })}
        </DataDisplay>
      </Section>
    </PageContainer>
  );
};

export default Iot_devices;

