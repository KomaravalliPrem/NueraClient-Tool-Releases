import React, { useState, useEffect, useCallback } from "react";
import { FileText, Download, Trash2, XCircle, AlertTriangle, CheckCircle, Info, X } from "lucide-react"; // Added new icons
import BackButton from "../components/BackButton"; 
import { doToast } from '../utils/toastHelper'; // Use guarded toast for notifications

const Log = () => {
  // State to hold the actual MQTT messages and System logs
  const [mqttLogs, setMqttLogs] = useState([]); 
  const [systemLogs, setSystemLogs] = useState([]); // NEW: State for application/system logs
  // State for search and filter inputs
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("All Levels");
  const [brokerFilter, setBrokerFilter] = useState("All Brokers");
  // State for loading and error messages
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // State for confirmation modal
  const [showClearConfirmation, setShowClearConfirmation] = useState(false);
  // State for filtering between MQTT and System logs
  const [logTypeFilter, setLogTypeFilter] = useState("All"); 

// --- MAPPER FUNCTIONS (ENHANCED) --------------------------------------------

  // Function to map raw MQTT message data to the Log component's expected format
  const mapMqttMessageToLogEntry = (messageData) => {
    let payloadContent = messageData.payload;
    let description = `Topic: ${messageData.topic}`;
    // let isJson = false;
    
    // Try to parse payload for display
    if (messageData.format === 'JSON') {
        try {
            const parsedPayload = JSON.parse(messageData.payload);
            payloadContent = JSON.stringify(parsedPayload, null, 2); // Pretty print JSON
            // isJson = true;
        } catch (e) {
            // Parsing failed, keep as is
        }
    }

    return {
      id: crypto.randomUUID(), // Add unique ID for better React key performance
      level: "INFO", // Log level for received MQTT data is typically INFO
      title: "MQTT Message Received",
      description: description,
      broker: messageData.profileName, 
      timestamp: new Date(messageData.timestamp).getTime(), // Use epoch time for sorting
      formattedTimestamp: new Date(messageData.timestamp).toLocaleString(),
      rawPayload: payloadContent, 
      isMqtt: true, // ⭐ NEW: Flag for log type
    };
  };

  // NEW: Mapper for system/connection events
    const mapSystemMessageToLogEntry = (messageData) => {
        // Defensive handling: messageData might be undefined, null, a string, or an object missing fields.
        if (!messageData) {
            const now = Date.now();
            return {
                id: crypto.randomUUID(),
                level: "INFO",
                title: "System Event",
                description: '(no message provided)',
                broker: 'System',
                timestamp: now,
                formattedTimestamp: new Date(now).toLocaleString(),
                rawPayload: '(N/A)',
                isMqtt: false,
            };
        }

        // If messageData is a primitive (string/number), treat it as the description
        const isPrimitive = (val) => (typeof val !== 'object' || val === null);
        const typeRaw = (!isPrimitive(messageData) && messageData.type) ? String(messageData.type) : 'event';

        // Prefer an explicit 'level' if provided by the system log producer (SystemLogManager)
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

        // Title: prefer an explicit 'type' when present, otherwise use level or a short excerpt of the message
        let title;
        if (!isPrimitive(messageData) && messageData.type) {
            const niceType = String(messageData.type).charAt(0).toUpperCase() + String(messageData.type).slice(1);
            title = niceType + (String(messageData.type) === 'message' ? ' Received' : ' Event');
        } else if (!isPrimitive(messageData) && messageData.level) {
            title = String(messageData.level).charAt(0).toUpperCase() + String(messageData.level).slice(1) + ' Event';
        } else {
            // Fallback: use first 6 words of the message as a short title if available
            const descCandidate = isPrimitive(messageData) ? String(messageData) : (messageData.message || 'System Event');
            title = descCandidate.split('\n')[0].split(' ').slice(0, 6).join(' ');
            if (!title || title.trim() === '') title = 'System Event';
        }

        const description = isPrimitive(messageData) ? String(messageData) : (messageData.message || String(messageData.message ?? ''));
        const broker = (!isPrimitive(messageData) && messageData.profileName) ? messageData.profileName : 'System';

        const ts = (!isPrimitive(messageData) && messageData.timestamp) ? new Date(messageData.timestamp).getTime() : Date.now();
        const formattedTs = (!isPrimitive(messageData) && messageData.timestamp) ? new Date(messageData.timestamp).toLocaleString() : new Date().toLocaleString();

        return {
            id: crypto.randomUUID(),
            level: level,
            title: title,
            description: description || '(no message)',
            broker: broker,
            timestamp: ts,
            formattedTimestamp: formattedTs,
            rawPayload: (!isPrimitive(messageData) && messageData.details) ? messageData.details : '(N/A)',
            isMqtt: false, // ⭐ NEW: Flag for log type
        };
    };

// --- DATA FETCHING & LISTENING (OPTIMIZED) ----------------------------------

  // Function to fetch initial logs (both MQTT and System)
  const fetchInitialLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (window.api && window.api.getPersistedMessages && window.api.getSystemLogs) {
        // 1. Fetch MQTT Messages
        const messagesMap = await window.api.getPersistedMessages();
        let loadedMqttMessages = [];
        for (const key in messagesMap) {
          if (Object.hasOwnProperty.call(messagesMap, key)) {
            loadedMqttMessages = loadedMqttMessages.concat(messagesMap[key]);
          }
        }
        const mappedMqttLogs = loadedMqttMessages.map(mapMqttMessageToLogEntry);
        setMqttLogs(mappedMqttLogs);

    // 2. Fetch System Logs (Connection events, etc.)
    const loadedSystemMessagesRaw = await window.api.getSystemLogs();
    const loadedSystemMessages = Array.isArray(loadedSystemMessagesRaw) ? loadedSystemMessagesRaw : [];
    // Filter out any falsy/malformed entries before mapping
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

  // Effect to load initial messages on component mount
  useEffect(() => {
    fetchInitialLogs();
  }, [fetchInitialLogs]);

  // Effect to listen for real-time MQTT message updates (OPTIMIZED)
  useEffect(() => {
    if (window.api && window.api.onNewMqttMessage) { // Assume a new API for single messages
      const cleanup = window.api.onNewMqttMessage((messageData) => {
        console.log("Log.jsx: Received new real-time MQTT message.");
        const newLog = mapMqttMessageToLogEntry(messageData);
        // OPTIMIZATION: Prepend the new log without re-sorting the entire list
        setMqttLogs((prevLogs) => [newLog, ...prevLogs]);
      });
      return cleanup;
    }
    
    // NEW: Listener for System Logs
    if (window.api && window.api.onNewSystemLog) {
      const cleanupSystem = window.api.onNewSystemLog((logData) => {
        console.log("Log.jsx: Received new real-time System log.");
        const newLog = mapSystemMessageToLogEntry(logData);
        // OPTIMIZATION: Prepend the new system log
        setSystemLogs((prevLogs) => [newLog, ...prevLogs]);
      });
      return cleanupSystem;
    }

  }, []);


// --- LOGIC & FILTERING ------------------------------------------------------

  // Combine all logs and sort by timestamp once
  const allLogs = [...mqttLogs, ...systemLogs].sort(
    (a, b) => b.timestamp - a.timestamp // Sort by epoch time descending
  );

  // Filtered logs based on search and dropdowns
  const filteredLogs = allLogs
    .filter((log) => {
      // Filter by Log Type
      if (logTypeFilter === 'MQTT' && !log.isMqtt) return false;
      if (logTypeFilter === 'System' && log.isMqtt) return false;

      // Filter by Level
      const matchLevel = levelFilter === "All Levels" || log.level === levelFilter;
      if (!matchLevel) return false;

      // Filter by Broker
      const matchBroker = brokerFilter === "All Brokers" || log.broker === brokerFilter;
      if (!matchBroker) return false;

      // Filter by Search (search title, description, broker, and raw payload)
      const searchLower = search.toLowerCase();
      return (
        log.title.toLowerCase().includes(searchLower) ||
        log.description.toLowerCase().includes(searchLower) ||
        log.broker.toLowerCase().includes(searchLower) ||
        log.rawPayload.toLowerCase().includes(searchLower)
      );
    });


  // Get unique broker names for the filter dropdown
  const uniqueBrokers = [...new Set(allLogs.map((log) => log.broker))].filter(b => b); // Filter out empty/null brokers

// --- ACTION HANDLERS --------------------------------------------------------

  // Function to format logs as plain text
  const formatLogsAsPlainText = (logs) => {
    // Use the combined 'allLogs' for export, regardless of current filter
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

  // Handle Export Logs
  const handleExportLogs = async () => {
    if (!window.api || !window.api.showSaveDialog || !window.api.writeFile) {
      doToast.error("File system API not available for export.");
      return;
    }

    try {
      const { filePath } = await window.api.showSaveDialog({
        title: "Export All Logs",
        defaultPath: `mqtt_logs_${Date.now()}.txt`,
        filters: [{ name: "Text Files", extensions: ["txt"] }],
      });

      if (filePath) {
        const dataToExport = formatLogsAsPlainText(allLogs); // Export ALL logs
        await window.api.writeFile(filePath, dataToExport);
        doToast.success("All logs exported successfully!");
      }
    } catch (err) {
      console.error("Failed to export logs:", err);
      doToast.error("Failed to export logs: " + err.message);
    }
  };

  // Handle Clear All Logs
  const handleClearAllLogs = () => {
    if (window.api && window.api.clearAllPersistedMessages) {
      setShowClearConfirmation(true);
    } else {
      doToast.error("API not available to clear logs.");
    }
  };

  const confirmClearAllLogs = async () => {
    setShowClearConfirmation(false);
    try {
      // Assuming you have a way to clear both MQTT and System logs in the main process
      await window.api.clearAllPersistedMessages();
      await window.api.clearAllSystemLogs();
      setMqttLogs([]); 
      setSystemLogs([]); // Clear both states in UI
      doToast.success("All logs cleared successfully!");
    } catch (err) {
      console.error("Failed to clear all logs:", err);
      doToast.error("Failed to clear all logs: " + err.message);
    }
  };

  const cancelClearAllLogs = () => {
    setShowClearConfirmation(false);
  };


// --- UTILITY COMPONENT (for Log Entry) --------------------------------------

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

    return (
      <div className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm hover:shadow-md transition duration-150 ease-in-out">
        <div className="flex justify-between items-start">
          <div>
            <span className={`text-sm px-2 py-1 rounded-full font-semibold mr-3 inline-flex items-center ${bg} ${text}`}>
              {icon}
              {log.level}
            </span>
            <span className="font-bold text-lg text-gray-900">
              {log.title}
            </span>
            <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap break-words">{log.description}</p>
            {/* Conditional display of Payload/Details */}
            {(log.rawPayload && log.rawPayload.trim() !== "" && log.rawPayload.trim() !== "(N/A)") && (
                <div className="mt-2 p-2 bg-gray-50 border border-gray-200 rounded-md text-xs text-gray-800">
                    <strong className="block mb-1">{log.isMqtt ? 'Payload' : 'Details'}:</strong>
                    <pre className="whitespace-pre-wrap break-words font-mono">{log.rawPayload}</pre>
                </div>
            )}
            <p className="text-xs text-purple-600 mt-2">
              Source: {log.broker}
            </p>
          </div>
          <div className="text-xs text-gray-500 whitespace-nowrap pt-1">
            {log.formattedTimestamp}
          </div>
        </div>
      </div>
    );
  };

// --- RENDER -----------------------------------------------------------------

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <BackButton to="/" />
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-extrabold text-gray-900 flex items-center">
          <FileText className="w-8 h-8 mr-3 text-purple-700" />
          Activity Log
        </h1>
        <div className="flex gap-3">
            <button
                onClick={handleExportLogs}
                className="inline-flex items-center bg-purple-800 text-white px-5 py-2 rounded-lg hover:bg-purple-900 transition duration-200 ease-in-out shadow-md"
            >
                <Download className="w-5 h-5 mr-2" /> Export All
            </button>
            <button
                onClick={handleClearAllLogs}
                className="inline-flex items-center bg-red-600 text-white px-5 py-2 rounded-lg hover:bg-red-700 transition duration-200 ease-in-out shadow-md"
            >
                <Trash2 className="w-5 h-5 mr-2" /> Clear All
            </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
          <strong className="font-bold">Error!</strong>
          <span className="block sm:inline"> {error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-4 mb-6">
        <input
          type="text"
          placeholder="Search logs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="p-3 border border-purple-300 rounded-lg flex-1 min-w-[200px] focus:ring-purple-500 focus:border-purple-500 shadow-sm"
        />

        {/* NEW: Log Type Filter */}
        <select
          className="p-3 border border-purple-300 rounded-lg shadow-sm focus:ring-purple-500 focus:border-purple-500"
          value={logTypeFilter}
          onChange={(e) => setLogTypeFilter(e.target.value)}
        >
          <option>All</option>
          <option>MQTT</option>
          <option>System</option>
        </select>

        <select
          className="p-3 border border-purple-300 rounded-lg shadow-sm focus:ring-purple-500 focus:border-purple-500"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
        >
          <option>All Levels</option>
          <option>INFO</option>
          <option>SUCCESS</option>
          <option>WARNING</option>
          <option>ERROR</option>
        </select>
        <select
          className="p-3 border border-purple-300 rounded-lg shadow-sm focus:ring-purple-500 focus:border-purple-500"
          value={brokerFilter}
          onChange={(e) => setBrokerFilter(e.target.value)}
        >
          <option>All Brokers</option>
          {uniqueBrokers.map((broker) => (
            <option key={broker} value={broker}>
              {broker}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="text-center text-purple-600 text-lg py-10">Loading logs...</p>
      ) : (
        <div className="space-y-4 max-h-[calc(100vh-250px)] overflow-y-auto pr-2">
          {filteredLogs.map((log) => (
            <LogEntry key={log.id} log={log} />
          ))}

          {filteredLogs.length === 0 && (
            <p className="text-center text-purple-600 text-lg py-10">No logs found matching your criteria.</p>
          )}
        </div>
      )}

      {/* Confirmation Modal for Clear All Logs (Remains Unchanged) */}
      {showClearConfirmation && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-sm w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-800">Confirm Clear Logs</h3>
              <button onClick={cancelClearAllLogs} className="text-gray-500 hover:text-gray-700">
                <XCircle className="w-6 h-6" />
              </button>
            </div>
            <p className="text-gray-700 mb-6">
              Are you sure you want to clear ALL log messages? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={cancelClearAllLogs}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition duration-150 ease-in-out"
              >
                Cancel
              </button>
              <button
                onClick={confirmClearAllLogs}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition duration-150 ease-in-out"
              >
                Clear Logs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Log;
