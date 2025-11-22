import React, { useState, useEffect, useCallback } from "react";
import { FileText, Download, Trash2, XCircle, AlertTriangle, CheckCircle, Info, X } from "lucide-react";
import BackButton from "../components/BackButton"; 
import { doToast } from '../utils/toastHelper';
import { useLanguage } from "../contexts/LanguageContext";
import logger from '../utils/logger';

const Log = () => {
  const { t } = useLanguage();
  
  const translateLogText = (text) => {
    if (!text) return text;
    return text
      .replace(/Client connected successfully to/g, t('clientConnectedTo') || 'Client connected successfully to')
      .replace(/Client disconnected successfully/g, t('clientDisconnected') || 'Client disconnected successfully')
      .replace(/Connection closed for profile/g, t('connectionClosedFor') || 'Connection closed for profile')
      .replace(/May auto-reconnect/g, t('mayAutoReconnect') || 'May auto-reconnect')
      .replace(/AI Service initialized for/g, t('aiServiceInitialized') || 'AI Service initialized for')
      .replace(/Model:/g, t('model') + ':' || 'Model:')
      .replace(/Client ID:/g, t('clientId') + ':' || 'Client ID:')
      .replace(/SDK not available; falling back to HTTP/g, t('sdkNotAvailable') || 'SDK not available; falling back to HTTP');
  };
  const [mqttLogs, setMqttLogs] = useState([]); 
  const [systemLogs, setSystemLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("All Levels");
  const [brokerFilter, setBrokerFilter] = useState("All Brokers");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showClearConfirmation, setShowClearConfirmation] = useState(false);
  const [logTypeFilter, setLogTypeFilter] = useState("All"); 

  const mapMqttMessageToLogEntry = (messageData) => {
    // Defensive mapping: live events may arrive with slightly different shapes
    if (!messageData) {
      const now = Date.now();
      return {
        id: crypto.randomUUID(),
        level: "INFO",
        title: t('mqttMessageReceived'),
        description: `${t('topic')}: (unknown)`,
        broker: t('unknown') || '(unknown)',
        timestamp: now,
        formattedTimestamp: new Date(now).toLocaleString(),
        rawPayload: '(N/A)',
        isMqtt: true,
      };
    }

    // Topic fallbacks
    const topicVal = messageData.topic ?? messageData.topicName ?? messageData.topic_id ?? '(unknown)';

    // Payload fallbacks and normalization
    let payloadContent = messageData.payload ?? messageData.message ?? '';
    if (payloadContent && typeof payloadContent !== 'string') {
      try {
        if (typeof Buffer !== 'undefined' && Buffer.isBuffer(payloadContent)) {
          payloadContent = payloadContent.toString();
        } else if (payloadContent instanceof Uint8Array) {
          payloadContent = new TextDecoder().decode(payloadContent);
        } else {
          payloadContent = JSON.stringify(payloadContent);
        }
      } catch (e) {
        payloadContent = String(payloadContent);
      }
    }

    // If indicated as JSON format, try to pretty-print
    if (messageData.format === 'JSON' && payloadContent) {
      try {
        const parsedPayload = JSON.parse(payloadContent);
        payloadContent = JSON.stringify(parsedPayload, null, 2);
      } catch (e) {
        // leave as-is if parsing fails
      }
    }

    const ts = messageData.timestamp ? new Date(messageData.timestamp).getTime() : Date.now();
    const formattedTs = messageData.timestamp ? new Date(messageData.timestamp).toLocaleString() : new Date().toLocaleString();

    return {
      id: crypto.randomUUID(),
      level: "INFO",
      title: t('mqttMessageReceived'),
      description: `${t('topic')}: ${topicVal}`,
      broker: messageData.profileName ?? messageData.profile ?? t('unknown') ?? '(unknown)',
      timestamp: ts,
      formattedTimestamp: formattedTs,
      rawPayload: payloadContent ?? '(N/A)',
      isMqtt: true,
    };
  };

    const mapSystemMessageToLogEntry = (messageData) => {
        if (!messageData) {
            const now = Date.now();
            return {
                id: crypto.randomUUID(),
                level: "INFO",
                title: t('systemEvent'),
                description: t('noMessage'),
                broker: t('system'),
                timestamp: now,
                formattedTimestamp: new Date(now).toLocaleString(),
                rawPayload: '(N/A)',
                isMqtt: false,
            };
        }

        const isPrimitive = (val) => (typeof val !== 'object' || val === null);
        const typeRaw = (!isPrimitive(messageData) && messageData.type) ? String(messageData.type) : 'event';

        let level = "INFO";
        const levelRaw = (!isPrimitive(messageData) && messageData.level) ? String(messageData.level) : typeRaw;
        const levelNormalized = String(levelRaw).toLowerCase();
        if (levelNormalized === 'error' || levelNormalized === 'disconnect') {
            level = "ERROR";
        } else if (levelNormalized === 'connect' || levelNormalized === 'success') {
            level = "SUCCESS";
        } else if (levelNormalized === 'warning') {
            level = "WARNING";
        } else {
            level = "INFO";
        }

        let title;
        if (!isPrimitive(messageData) && messageData.type) {
            const niceType = String(messageData.type).charAt(0).toUpperCase() + String(messageData.type).slice(1);
            title = niceType + (String(messageData.type) === 'message' ? ' Received' : ` ${t('event')}`);
        } else if (!isPrimitive(messageData) && messageData.level) {
            const levelStr = String(messageData.level);
            if (levelStr.toLowerCase() === 'success') {
                title = `${t('success')} ${t('event')}`;
            } else if (levelStr.toLowerCase() === 'warning') {
                title = `${t('warning')} ${t('event')}`;
            } else if (levelStr.toLowerCase() === 'error') {
                title = `${t('error')} ${t('event')}`;
            } else if (levelStr.toLowerCase() === 'info') {
                title = `${t('info')} ${t('event')}`;
            } else {
                title = levelStr.charAt(0).toUpperCase() + levelStr.slice(1) + ` ${t('event')}`;
            }
        } else {
            const descCandidate = isPrimitive(messageData) ? String(messageData) : (messageData.message || t('systemEvent'));
            title = descCandidate.split('\n')[0].split(' ').slice(0, 6).join(' ');
            if (!title || title.trim() === '') title = t('systemEvent');
        }

        const description = isPrimitive(messageData) ? String(messageData) : (messageData.message || String(messageData.message ?? ''));
        const broker = (!isPrimitive(messageData) && messageData.profileName) ? messageData.profileName : t('system');

        const ts = (!isPrimitive(messageData) && messageData.timestamp) ? new Date(messageData.timestamp).getTime() : Date.now();
        const formattedTs = (!isPrimitive(messageData) && messageData.timestamp) ? new Date(messageData.timestamp).toLocaleString() : new Date().toLocaleString();

        return {
            id: crypto.randomUUID(),
            level: level,
            title: title,
            description: description || t('noMessage'),
            broker: broker,
            timestamp: ts,
            formattedTimestamp: formattedTs,
            rawPayload: (!isPrimitive(messageData) && messageData.details) ? messageData.details : '(N/A)',
            isMqtt: false,
        };
    };

  const fetchInitialLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (window.api && window.api.getPersistedMessages && window.api.getSystemLogs) {
        const messagesMap = await window.api.getPersistedMessages();
        let loadedMqttMessages = [];
        for (const key in messagesMap) {
          if (Object.hasOwnProperty.call(messagesMap, key)) {
            loadedMqttMessages = loadedMqttMessages.concat(messagesMap[key]);
          }
        }
        const mappedMqttLogs = loadedMqttMessages.map(mapMqttMessageToLogEntry);
        setMqttLogs(mappedMqttLogs);

    const loadedSystemMessagesRaw = await window.api.getSystemLogs();
    const loadedSystemMessages = Array.isArray(loadedSystemMessagesRaw) ? loadedSystemMessagesRaw : [];
    const mappedSystemLogs = loadedSystemMessages.filter(Boolean).map(mapSystemMessageToLogEntry);
    setSystemLogs(mappedSystemLogs);
      } else {
        setError("API functions not available to load logs.");
      }
    } catch (err) {
      console.error("Failed to load persisted logs:", err);
      setError("Failed to load logs: " + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialLogs();
  }, [fetchInitialLogs]);

  useEffect(() => {
    const cleanupFunctions = [];
    
    if (window.api && window.api.onNewMqttMessage) {
      const cleanup = window.api.onNewMqttMessage((messageData) => {
        logger.log("Log.jsx: Received new real-time MQTT message:", messageData);
        const newLog = mapMqttMessageToLogEntry(messageData);
        setMqttLogs((prevLogs) => [newLog, ...prevLogs]);
      });
      cleanupFunctions.push(cleanup);
    }
    
    if (window.api && window.api.onNewSystemLog) {
      const cleanupSystem = window.api.onNewSystemLog((logData) => {
        logger.log("Log.jsx: Received new real-time System log:", logData);
        const newLog = mapSystemMessageToLogEntry(logData);
        setSystemLogs((prevLogs) => [newLog, ...prevLogs]);
      });
      cleanupFunctions.push(cleanupSystem);
    }

    return () => {
      cleanupFunctions.forEach(cleanup => {
        if (typeof cleanup === 'function') cleanup();
      });
    };
  }, []);

  const allLogs = [...mqttLogs, ...systemLogs].sort(
    (a, b) => b.timestamp - a.timestamp
  );

  const filteredLogs = allLogs
    .filter((log) => {
      if (logTypeFilter === 'MQTT' && !log.isMqtt) return false;
      if (logTypeFilter === 'System' && log.isMqtt) return false;

      const matchLevel = levelFilter === "All Levels" || log.level === levelFilter;
      if (!matchLevel) return false;

      const matchBroker = brokerFilter === "All Brokers" || log.broker === brokerFilter;
      if (!matchBroker) return false;

      const searchLower = search.toLowerCase();
      return (
        log.title.toLowerCase().includes(searchLower) ||
        log.description.toLowerCase().includes(searchLower) ||
        log.broker.toLowerCase().includes(searchLower) ||
        log.rawPayload.toLowerCase().includes(searchLower)
      );
    });

  const uniqueBrokers = [...new Set(allLogs.map((log) => log.broker))].filter(b => b);

  const formatLogsAsPlainText = (logs) => {
    if (!logs || logs.length === 0) {
      return "No log entries available.";
    }

    let plainTextOutput = "";
    logs.forEach((log, index) => {
      plainTextOutput += `--- Log Entry ${index + 1} ---\n`;
      plainTextOutput += `Type: ${log.isMqtt ? 'MQTT Message' : 'System Event'}\n`;
      plainTextOutput += `Level: ${log.level}\n`;
      plainTextOutput += `Title: ${log.title}\n`;
      plainTextOutput += `Description: ${log.description}\n`;
      plainTextOutput += `Source: ${log.broker}\n`;
      plainTextOutput += `Timestamp: ${log.formattedTimestamp}\n`;
      if (log.rawPayload && log.rawPayload.trim() !== "" && log.rawPayload.trim() !== "(N/A)") {
        plainTextOutput += `Details/Payload:\n${log.rawPayload}\n`;
      }
      plainTextOutput += "-----------------\n\n";
    });
    return plainTextOutput;
  };

  const handleExportLogs = async () => {
    if (!window.api || !window.api.showSaveDialog || !window.api.writeFile) {
      doToast.t.error('fileSystemApiNotAvailable');
      return;
    }

    try {
      const { filePath } = await window.api.showSaveDialog({
        title: "Export All Logs",
        defaultPath: `mqtt_logs_${Date.now()}.txt`,
        filters: [{ name: "Text Files", extensions: ["txt"] }],
      });

      if (filePath) {
        const dataToExport = formatLogsAsPlainText(allLogs);
        await window.api.writeFile(filePath, dataToExport);
        doToast.t.success('allLogsExportedSuccessfully');
      }
    } catch (err) {
      console.error("Failed to export logs:", err);
      doToast.t.error('failedToExportLogs', { error: err.message });
    }
  };

  const handleClearAllLogs = () => {
    if (window.api && window.api.clearAllPersistedMessages) {
      setShowClearConfirmation(true);
    } else {
      doToast.t.error('apiNotAvailableToClearLogs');
    }
  };

  const confirmClearAllLogs = async () => {
    setShowClearConfirmation(false);
    try {
      await window.api.clearAllPersistedMessages();
      await window.api.clearAllSystemLogs();
      setMqttLogs([]); 
      setSystemLogs([]);
      doToast.t.success('allLogsClearedSuccessfully');
    } catch (err) {
      console.error("Failed to clear all logs:", err);
      doToast.t.error('failedToClearAllLogs', { error: err.message });
    }
  };

  const cancelClearAllLogs = () => {
    setShowClearConfirmation(false);
  };

  const getLevelStyle = (level) => {
    switch (level) {
      case "SUCCESS":
        return { bg: "bg-green-100", text: "text-green-700", icon: <CheckCircle className="w-4 h-4 mr-1" /> };
      case "ERROR":
        return { bg: "bg-red-100", text: "text-red-700", icon: <X className="w-4 h-4 mr-1" /> };
      case "WARNING":
        return { bg: "bg-yellow-100", text: "text-yellow-700", icon: <AlertTriangle className="w-4 h-4 mr-1" /> };
      case "INFO":
      default:
        return { bg: "bg-blue-100", text: "text-blue-700", icon: <Info className="w-4 h-4 mr-1" /> };
    }
  };

  const LogEntry = ({ log }) => {
    const { bg, text, icon } = getLevelStyle(log.level);
    const levelLabel = log.level === 'SUCCESS' ? t('success').toUpperCase() : 
                       log.level === 'WARNING' ? t('warning').toUpperCase() : 
                       log.level === 'ERROR' ? t('error').toUpperCase() : 
                       log.level === 'INFO' ? t('info').toUpperCase() : log.level;

    return (
      <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm border border-gray-200 dark:border-dark-border p-4 rounded-lg shadow-sm hover:shadow-md dark:hover:shadow-dark-md transition duration-150 ease-in-out">
        <div className="flex justify-between items-start">
          <div>
            <span className={`text-sm px-2 py-1 rounded-full font-semibold mr-3 inline-flex items-center ${bg} ${text}`}>
              {icon}
              {levelLabel}
            </span>
            <span className="font-bold text-lg text-gray-900 dark:text-dark-text-primary">
              {log.title}
            </span>
            <p className="text-sm text-gray-700 dark:text-dark-text-secondary mt-2 whitespace-pre-wrap break-words">{translateLogText(log.description)}</p>
            {(log.rawPayload && log.rawPayload.trim() !== "" && log.rawPayload.trim() !== "(N/A)") && (
                <div className="mt-2 p-2 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-dark-border rounded-md text-xs text-gray-800 dark:text-dark-text-primary">
                    <strong className="block mb-1">{log.isMqtt ? t('payload') : t('details')}:</strong>
                    <pre className="whitespace-pre-wrap break-words font-mono">{translateLogText(log.rawPayload)}</pre>
                </div>
            )}
            <p className="text-xs text-purple-600 dark:text-dark-accent-purple mt-2">
              {t('source')}: {translateLogText(log.broker)}
            </p>
          </div>
          <div className="text-xs text-gray-500 dark:text-dark-text-muted whitespace-nowrap pt-1">
            {log.formattedTimestamp}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-slate-900 min-h-screen transition-colors duration-300">
      <BackButton to="/" />
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-dark-text-primary flex items-center">
          <FileText className="w-8 h-8 mr-3 text-purple-700 dark:text-dark-accent-purple" />
          {t('activityLog')}
        </h1>
        <div className="flex gap-3">
            <button
                onClick={handleExportLogs}
                className="inline-flex items-center bg-purple-800 dark:bg-dark-accent-purple text-white px-5 py-2 rounded-lg hover:bg-purple-900 dark:hover:bg-purple-600 transition duration-200 ease-in-out shadow-md"
            >
                <Download className="w-5 h-5 mr-2" /> {t('exportAll')}
            </button>
            <button
                onClick={handleClearAllLogs}
                className="inline-flex items-center bg-red-600 dark:bg-dark-accent-red text-white px-5 py-2 rounded-lg hover:bg-red-700 dark:hover:bg-red-600 transition duration-200 ease-in-out shadow-md"
            >
                <Trash2 className="w-5 h-5 mr-2" /> {t('clearAll')}
            </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-700 text-red-700 dark:text-red-300 px-4 py-3 rounded relative mb-4" role="alert">
          <strong className="font-bold">{t('error')}!</strong>
          <span className="block sm:inline"> {error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-4 mb-6 overflow-visible">
        <input
          type="text"
          placeholder={t('searchLogs')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="p-3 border border-purple-300 dark:border-dark-border rounded-lg flex-1 min-w-[200px] bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-purple-500 dark:focus:ring-dark-accent-purple focus:border-purple-500 dark:focus:border-dark-accent-purple shadow-sm"
        />

        <select
          className="p-3 border border-purple-300 dark:border-dark-border rounded-lg shadow-sm bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-purple-500 dark:focus:ring-dark-accent-purple focus:border-purple-500 dark:focus:border-dark-accent-purple min-w-[120px] max-w-[220px]"
          value={logTypeFilter}
          onChange={(e) => setLogTypeFilter(e.target.value)}
        >
          <option>{t('all')}</option>
          <option>{t('mqtt')}</option>
          <option>{t('system')}</option>
        </select>

        <select
          className="p-3 border border-purple-300 dark:border-dark-border rounded-lg shadow-sm bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-purple-500 dark:focus:ring-dark-accent-purple focus:border-purple-500 dark:focus:border-dark-accent-purple min-w-[140px] max-w-[240px]"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
        >
          <option>{t('allLevels')}</option>
          <option>{t('info')}</option>
          <option>{t('success')}</option>
          <option>{t('warning')}</option>
          <option>{t('error')}</option>
        </select>
        <select
          className="p-3 border border-purple-300 dark:border-dark-border rounded-lg shadow-sm bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:ring-purple-500 dark:focus:ring-dark-accent-purple focus:border-purple-500 dark:focus:border-dark-accent-purple min-w-[160px] max-w-[300px]"
          value={brokerFilter}
          onChange={(e) => setBrokerFilter(e.target.value)}
        >
          <option>{t('allBrokers')}</option>
          {uniqueBrokers.map((broker) => (
            <option key={broker} value={broker}>
              {broker}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-center text-purple-600 dark:text-dark-accent-purple text-lg py-10">{t('loadingLogs')}</p>
      ) : (
        <div className="space-y-4 max-h-[calc(100vh-250px)] overflow-y-auto pr-2">
          {filteredLogs.map((log) => (
            <LogEntry key={log.id} log={log} />
          ))}

          {filteredLogs.length === 0 && (
            <p className="text-center text-purple-600 dark:text-dark-accent-purple text-lg py-10">{t('noLogsFound')}</p>
          )}
        </div>
      )}

      {showClearConfirmation && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 dark:bg-black dark:bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md p-6 rounded-lg shadow-xl dark:shadow-dark-xl border dark:border-dark-border max-w-sm w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-800 dark:text-dark-text-primary">{t('confirmClearLogs')}</h3>
              <button onClick={cancelClearAllLogs} className="text-gray-500 dark:text-dark-text-muted hover:text-gray-700 dark:hover:text-dark-text-secondary">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            <p className="text-gray-700 dark:text-dark-text-secondary mb-6">
              {t('clearLogsWarning')}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={cancelClearAllLogs}
                className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-md text-gray-700 dark:text-dark-text-primary hover:bg-gray-100 dark:hover:bg-slate-700 transition duration-150 ease-in-out"
              >
                {t('cancel')}
              </button>
              <button
                onClick={confirmClearAllLogs}
                className="px-4 py-2 bg-red-600 dark:bg-dark-accent-red text-white rounded-md hover:bg-red-700 dark:hover:bg-red-600 transition duration-150 ease-in-out"
              >
                {t('clearLogs')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Log;
