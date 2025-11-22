import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { doToast } from "../utils/toastHelper";
import { useLanguage } from "../contexts/LanguageContext";
import logger from '../utils/logger';

const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [connections, setConnections] = useState([]);
  const [search, setSearch] = useState("");
  // ⭐ MODIFIED: Sort state to allow for 'name-asc', 'name-desc', 'created-asc', 'created-desc'
  const [sortOrder, setSortOrder] = useState("created-desc"); // Default to newest first (creation descending)
  // Using a Map for connectedClientStates is good for efficient lookups by clientId
  const [connectedClientStates, setConnectedClientStates] = useState(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [isApiReady, setIsApiReady] = useState(false); // State to track if window.api is ready

  // useRef for connectedClientStates and connections to access their latest values in listener callbacks
  const connectionsRef = useRef(connections);
  const connectedClientStatesRef = useRef(connectedClientStates);

  // Effect to keep refs updated with the latest state values
  useEffect(() => {
    connectionsRef.current = connections;
    connectedClientStatesRef.current = connectedClientStates;
    // logger.log("Dashboard: connectionsRef and connectedClientStatesRef updated.");
  }, [connections, connectedClientStates]); // Runs when either state changes

  // Effect to check for window.api readiness and set isApiReady
  useEffect(() => {
    // logger.log("Dashboard: Checking window.api readiness...");
    if (window.api) {
      // logger.log("Dashboard: window.api IS available. Setting isApiReady to true.");
      setIsApiReady(true);
    } else {
      // logger.log("Dashboard: window.api NOT yet available.");
    }
  }, []); // Run once on mount

  // Callback to load all saved connections from Electron Store
  const loadConnections = useCallback(async () => {
    // logger.log("Dashboard: loadConnections called.");
    if (window.api && window.api.getConnections) {
      try {
        setIsLoading(true);
        const storedConnections = await window.api.getConnections();
        setConnections(storedConnections || []);
        // logger.log("Dashboard: Connections loaded:", storedConnections);
      } catch (error) {
        console.error("Dashboard: Error loading connections:", error);
        setTimeout(() => doToast.t.error('failedToLoadProfiles'), 0); // Defer toast
        setConnections([]);
      } finally {
        setIsLoading(false);
      }
    } else {
      console.error("Dashboard: Electron API for getConnections not available.");
      // toast will be handled by the main useEffect if isApiReady is false.
      setIsLoading(false);
    }
  }, []); // No dependencies for useCallback, as it relies on window.api which is stable

  // Callback to get the initial connected client status from the main process
  // This will be called whenever the component mounts (after API is ready)
  const getInitialConnectedStatus = useCallback(async () => {
    // logger.log("Dashboard: getInitialConnectedStatus called.");
    if (window.api && window.api.getConnectedClientInfo) {
      try {
        const infoArray = await window.api.getConnectedClientInfo();
        const initialStates = new Map();
        infoArray.forEach((info) => {
          initialStates.set(info.clientId, info);
        });
        setConnectedClientStates(initialStates);
        // logger.log("Dashboard: Initial connected states loaded:", initialStates);
      } catch (error) {
        console.error("Dashboard: Error getting initial connected client info:", error);
        // No toast here usually, as this runs on load and might spam if many errors
      }
    } else {
      console.error("Dashboard: Electron API for getConnectedClientInfo not available.");
      // toast will be handled by the main useEffect if isApiReady is false.
    }
  }, []); // No dependencies for useCallback, as it relies on window.api which is stable

  // ⭐ NEW EFFECT: Load persisted sort order on component mount
  useEffect(() => {
    const loadPersistedSortOrder = async () => {
      if (isApiReady && window.api && window.api.getDashboardSortOrder) {
        try {
          const savedSortOrder = await window.api.getDashboardSortOrder();
          if (savedSortOrder) {
            setSortOrder(savedSortOrder);
            logger.log("Dashboard: Loaded persisted sort order:", savedSortOrder);
          }
        } catch (error) {
          console.error("Dashboard: Error loading persisted sort order:", error);
        }
      }
    };
    loadPersistedSortOrder();
  }, [isApiReady]); // Run when API is ready

  // ⭐ NEW EFFECT: Save sort order whenever it changes
  useEffect(() => {
    if (isApiReady && window.api && window.api.setDashboardSortOrder) {
      // Debounce saving to avoid excessive writes to store
      const handler = setTimeout(() => {
        window.api.setDashboardSortOrder(sortOrder);
      }, 300); // Save after 300ms of no change

      return () => clearTimeout(handler);
    }
  }, [sortOrder, isApiReady]); // Run when sortOrder or API readiness changes


  // Main useEffect for initial data loading and setting up listeners
  useEffect(() => {
    // logger.log("Dashboard: Main useEffect triggered. isApiReady:", isApiReady);
    if (isApiReady) {
      // Only call data loading functions once API is ready
      loadConnections();
      getInitialConnectedStatus(); // Call this here to ensure it runs on mount when API is ready

      // Listener for MQTT connection status updates from the main process
      // This listener is set up ONCE when isApiReady becomes true
      const handleMqttStatus = (status, message, receivedClientId, receivedProfileName) => {
        // logger.log(`--- handleMqttStatus Triggered ---`);
        // logger.log(`Status: ${status}, Message: ${message}, Received Client ID: ${receivedClientId}, Received Profile Name: ${receivedProfileName}`);
        // logger.log(`Current 'connections' state in handler closure (via ref):`, connectionsRef.current.map(c => c.name));
        // logger.log(`Current 'connectedClientStates' before update:`, Array.from(connectedClientStatesRef.current.keys())); // Use ref here

        // Use the functional update form of setState to get the latest state
        setConnectedClientStates((prevStates) => {
          const newStates = new Map(prevStates); // Create a new Map for immutability

          const matchingConnection = connectionsRef.current.find(
            // Use ref for connections
            (conn) => conn.name === receivedProfileName
          );

          const clientIdToUse = receivedClientId;

          // logger.log(`Client ID to Use for Map operation:`, clientIdToUse);
          // logger.log(`Profile Name to Use for Map operation:`, receivedProfileName);

          if (!clientIdToUse || !receivedProfileName) {
            console.error(
              "Dashboard: MQTT status update received without a valid Client ID or Profile Name for mapping. Status:",
              status,
              "Message:",
              message
            );
            return prevStates;
          }

          if (status === "success") {
            // Defer toast notification
            try {
              const parsed = JSON.parse(message);
              if (parsed.key && parsed.params) {
                setTimeout(() => doToast.t.success(parsed.key, parsed.params), 0);
              } else {
                setTimeout(() => doToast.t.success('mqttConnected', { profile: receivedProfileName }), 0);
              }
            } catch {
              setTimeout(() => doToast.t.success('mqttConnected', { profile: receivedProfileName }), 0);
            }
            newStates.set(clientIdToUse, {
              clientId: clientIdToUse,
              profileName: receivedProfileName,
              name: matchingConnection?.name || receivedProfileName, // Ensure name is passed
              host: matchingConnection?.host, // Ensure host is passed
              port: matchingConnection?.port, // Ensure port is passed
              // Potentially add other connection details if needed in the connected state
            });
            // logger.log(`Dashboard: SET - Client ${clientIdToUse} (Profile: ${receivedProfileName}) marked as connected.`);
          } else if (status === "error" || status === "closed" || status === "disconnected") {
            // Defer toast notification
            setTimeout(
              () => doToast.t.warning('connectionClosed', { profile: receivedProfileName }),
              0
            ); // Defer toast
            newStates.delete(clientIdToUse);
            // logger.log(`Dashboard: DELETE - Client ${clientIdToUse} (Profile: ${receivedProfileName}) removed.`);
          } else if (status === "reconnecting") {
            // Handle reconnecting status if needed
            setTimeout(
              () => doToast.t.info('attemptingReconnect', { profile: receivedProfileName }),
              0
            ); // Defer toast
            // No change to connectedClientStates needed for reconnecting, as it's still "active"
          }
          // logger.log(`Dashboard: 'connectedClientStates' after update attempt:`, Array.from(newStates.keys()));
          return newStates;
        });
      };

      // Only set up the listener if window.api.onMqttConnectStatus is confirmed available
      // logger.log("DEBUG: Listener Setup - window.api.onMqttConnectStatus available?", !!(window.api && window.api.onMqttConnectStatus));
      if (window.api && window.api.onMqttConnectStatus) {
        const cleanup = window.api.onMqttConnectStatus(handleMqttStatus);
        return () => {
          // logger.log("Dashboard: Cleaning up MQTT status listener.");
          if (cleanup) cleanup();
        };
      } else {
        console.error(
          "Dashboard: Electron API for onMqttConnectStatus not available for listener setup (isApiReady is true)."
        );
        setTimeout(
          () =>
            doToast.t.error('electronApiNotAvailable'),
          0
        ); // Defer toast
      }
    } else {
      // logger.log("Dashboard: Deferring initial data load and listener setup until API is ready.");
    }
  }, [isApiReady, loadConnections, getInitialConnectedStatus]); // Dependencies: only re-run if isApiReady changes or these callbacks change

  const _handleDisconnectSpecific = useCallback(
    async (clientId) => {
      // logger.log(`Dashboard: Requesting disconnect for client ID: ${clientId}`);
      if (!isApiReady) {
        logger.warn("Dashboard: Skipping disconnectSpecific, API not ready.");
        return;
      }

      if (!window.api || !window.api.mqttDisconnectClient) {
        setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0); // Defer toast
        console.error("Dashboard: Electron API for mqttDisconnectClient not available.");
        return;
      }
      setTimeout(() => doToast.t.info('initiatingDisconnection', { clientId }), 0); // Defer toast
      window.api.mqttDisconnectClient(clientId);
      // Optimistic update - this will be confirmed by the mqtt-connect-status listener
      setConnectedClientStates((prevStates) => {
        const newStates = new Map(prevStates);
        newStates.delete(clientId);
        // logger.log(`Dashboard: Optimistically DELETE - Client ${clientId} removed from states. New states:`, Array.from(newStates.keys()));
        return newStates;
      });
    },
    [isApiReady]
  );

  const handleConnect = useCallback(
    async (connectionToConnect) => {
      // logger.log(`Dashboard: handleConnect called for profile: ${connectionToConnect.name}`);
      if (!isApiReady) {
        logger.warn("Dashboard: Skipping connect, API not ready.");
        return;
      }

      if (!window.api || !window.api.mqttConnect || !window.api.mqttDisconnectProfile) {
        setTimeout(
          () => doToast.t.error('electronApiNotAvailable'),
          0
        ); // Defer toast
        console.error("Dashboard: Electron API for mqttConnect or mqttDisconnectProfile not available.");
        return;
      }

      // Determine if ANY client associated with this profile is connected
      const isProfileConnected = Array.from(connectedClientStatesRef.current.values()).some(
        // Use ref here
        (clientInfo) => clientInfo.profileName === connectionToConnect.name
      );

      if (isProfileConnected) {
        // If already connected, attempt to disconnect existing clients for this profile
        // logger.log(`Dashboard: Profile '${connectionToConnect.name}' has active clients. Initiating profile-wide disconnect.`);
        await window.api.mqttDisconnectProfile(connectionToConnect.name);
        setTimeout(
          () => doToast.t.info('activeConnectionsDisconnected', { profile: connectionToConnect.name }),
          0
        ); // Defer toast
        return;
      }

      setTimeout(
        () => doToast.t.info('attemptingConnect', { profile: connectionToConnect.name || connectionToConnect.host }),
        0
      ); // Defer toast
      window.api.mqttConnect(connectionToConnect);
      // State update will be handled by the 'mqtt-connect-status' listener
    },
    [isApiReady] // connectedClientStates removed, using ref inside callback
  );

  // MODIFIED: handleDelete now accepts 'id' instead of 'index'
  const handleDelete = useCallback(
    async (idToDelete) => {
      // logger.log(`Dashboard: handleDelete called for ID: ${idToDelete}`);
      if (!isApiReady) {
        logger.warn("Dashboard: Skipping delete, API not ready.");
        return;
      }

      if (!window.api || !window.api.deleteConnection || !window.api.getConnections) {
        setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0); // Defer toast
        console.error("Dashboard: Electron API for deleteConnection/getConnections not available.");
        return;
      }

      // Find the connection to delete by its ID
      const connectionToDelete = connectionsRef.current.find(conn => conn.id === idToDelete);
      if (connectionToDelete) {
        const clientsForThisProfile = Array.from(connectedClientStatesRef.current.values()).filter(
          (clientInfo) => clientInfo.profileName === connectionToDelete.name
        );
        if (clientsForThisProfile.length > 0) {
          await window.api.mqttDisconnectProfile(connectionToDelete.name);
          setTimeout(
            () => doToast.t.info('activeConnectionsDisconnected', { profile: connectionToDelete.name }),
            0
          );
        }
      }

      try {
        // MODIFIED: Pass ID to deleteConnection
        await window.api.deleteConnection(idToDelete);
        setTimeout(() => doToast.t.success('profileDeleted'), 0);
        loadConnections();
        getInitialConnectedStatus();
      } catch (error) {
        console.error("Dashboard: Error deleting connection:", error);
        setTimeout(() => doToast.t.error('failedToDeleteProfile'), 0);
      }
    },
    [isApiReady, loadConnections, getInitialConnectedStatus]
  );

  // MODIFIED: Sorting logic to include creation date
  const sortedAndFilteredConnections = connections
    .filter((conn) => conn.name?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sortOrder === "name-asc") {
        return a.name.localeCompare(b.name);
      } else if (sortOrder === "name-desc") {
        return b.name.localeCompare(a.name);
      } else if (sortOrder === "created-asc") {
        return (a.createdAt || 0) - (b.createdAt || 0); // Sort by timestamp ascending
      } else if (sortOrder === "created-desc") {
        return (b.createdAt || 0) - (a.createdAt || 0); // Sort by timestamp descending
      }
      return 0; // Default no sort if sortOrder is unrecognized
    });

  if (isLoading || !isApiReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-dark-bg-secondary px-4">
        <p className="text-xl text-slate-600 dark:text-dark-text-secondary">{t('loading')}...</p>
      </div>
    );
  }

  if (connections.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-dark-bg-secondary px-4">
        <div className="flex flex-col items-center justify-center text-center space-y-6 w-full max-w-md -translate-y-10">
          <h1 className="text-3xl font-bold text-slate-800 dark:text-dark-text-primary">{t('welcomeToMqtt')}</h1>
          <p className="text-slate-600 dark:text-dark-text-secondary">
            {t('createFirstProfile')}
          </p>
          <button
            onClick={() => navigate("/connections")}
            className="flex items-center justify-center gap-2 bg-slack-primary dark:bg-dark-accent-purple text-white px-6 py-3 rounded-lg hover:bg-slack-hover dark:hover:bg-purple-600 transition-all duration-200 shadow-md dark:shadow-dark-md hover:shadow-lg dark:hover:shadow-dark-lg"
          >
            <Plus size={18} /> {t('createNewProfile')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-dark-bg-primary dark:via-slate-900 dark:to-slate-800 min-h-screen transition-all duration-300">
      <div className="bg-white/80 dark:bg-dark-bg-secondary/80 p-6 rounded-xl shadow-xl dark:shadow-dark-xl border border-gray-200/50 dark:border-dark-border/50 flex justify-between items-center flex-wrap gap-4 backdrop-blur-md transition-all duration-300 hover:shadow-2xl dark:hover:shadow-dark-2xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-dark-text-primary mb-1">{t('savedProfiles')}</h1>
          <p className="text-sm text-slate-500 dark:text-dark-text-muted">
            {t('manageProfiles')}
          </p>
        </div>
        <button
          onClick={() => navigate("/connections")}
          className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-dark-accent-purple dark:to-purple-700 text-white px-5 py-2 rounded-lg hover:from-indigo-700 hover:to-purple-700 dark:hover:from-purple-600 dark:hover:to-purple-800 shadow-lg dark:shadow-dark-lg hover:shadow-xl dark:hover:shadow-dark-xl transition-all duration-300 backdrop-blur-sm"
        >
          <Plus size={18} /> {t('addNewProfile')}
        </button>
      </div>

      <div className="flex justify-between items-center flex-wrap gap-4">
        <input
          type="text"
          placeholder={t('searchProfiles')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input w-full sm:w-1/2 border border-gray-300/50 dark:border-dark-border/50 bg-white/80 dark:bg-dark-bg-tertiary/80 text-gray-900 dark:text-dark-text-primary px-3 py-1.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400/50 dark:focus:ring-dark-accent-purple/50 focus:border-transparent transition-all duration-300 backdrop-blur-sm shadow-sm hover:shadow-md"
        />
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="px-3 py-1.5 border border-gray-300/50 dark:border-dark-border/50 bg-white/80 dark:bg-dark-bg-tertiary/80 text-gray-900 dark:text-dark-text-primary rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400/50 dark:focus:ring-dark-accent-purple/50 transition-all duration-300 backdrop-blur-sm shadow-sm hover:shadow-md"
        >
          <option value="created-desc">{t('sortByCreationNewest')}</option>
          <option value="created-asc">{t('sortByCreationOldest')}</option>
          <option value="name-asc">{t('sortByNameAZ')}</option>
          <option value="name-desc">{t('sortByNameZA')}</option>
        </select>
      </div>

      {sortedAndFilteredConnections.length === 0 ? (
        <p className="text-center text-gray-500 dark:text-dark-text-muted mt-8">{t('noMatchingConnections')}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg shadow-xl dark:shadow-dark-xl border border-gray-200/50 dark:border-dark-border/50 backdrop-blur-md transition-all duration-300">
          <table className="min-w-full bg-white/80 dark:bg-dark-bg-secondary/80 backdrop-blur-sm">
            <thead>
              <tr className="bg-gray-100/80 dark:bg-dark-bg-tertiary/80 text-left text-gray-600 dark:text-dark-text-secondary text-sm uppercase backdrop-blur-sm transition-all duration-300">
                <th className="px-6 py-3 rounded-tl-lg">{t('name')}</th>
                <th className="px-6 py-3">{t('host')}</th>
                <th className="px-6 py-3">{t('port')}</th>
                <th className="px-6 py-3 text-center rounded-tr-lg">{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedAndFilteredConnections.map((conn) => {
                // Determine if ANY client associated with this profile is connected
                const isProfileConnected = Array.from(connectedClientStates.values()).some(
                  (clientInfo) => clientInfo.profileName === conn.name
                );

                return (
                  <tr
                    key={conn.id}
                    className="border-t border-gray-200/50 dark:border-dark-border/50 odd:bg-white/60 dark:odd:bg-dark-bg-secondary/60 even:bg-gray-50/60 dark:even:bg-dark-bg-tertiary/60 hover:bg-slate-50/80 dark:hover:bg-slate-700/60 backdrop-blur-sm transition-all duration-300"
                  >
                    <td className="px-6 py-4 font-medium text-slate-800 dark:text-dark-text-primary">
                      {conn.name || "Unnamed"}
                    </td>
                    <td className="px-6 py-4 text-slate-700 dark:text-dark-text-secondary">{conn.host}</td>
                    <td className="px-6 py-4 text-slate-700 dark:text-dark-text-secondary">{conn.port}</td>
                    <td className="px-6 py-4 flex gap-3 justify-center">
                      <button
                        onClick={() =>
                          navigate("/connections", { state: { editId: conn.id } })
                        }
                        className="text-indigo-500 dark:text-dark-accent-blue hover:text-indigo-700 dark:hover:text-blue-400 p-1 rounded-md hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors duration-200"
                        title={t('edit')}
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        onClick={() => handleDelete(conn.id)}
                        className="text-red-500 dark:text-dark-accent-red hover:text-red-700 dark:hover:text-red-400 p-1 rounded-md hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors duration-200"
                        title={t('delete')}
                      >
                        <Trash2 size={18} />
                      </button>
                      <button
                        onClick={() => handleConnect(conn)}
                        className={`font-semibold px-3 py-1 rounded-md transition-colors duration-200 flex items-center gap-1
                           ${
                             isProfileConnected
                               ? "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-900/60"
                               : "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900/60"
                           }`}
                        title={isProfileConnected ? t('disconnect') : t('connect')}
                      >
                        {isProfileConnected ? <span>{t('disconnect')}</span> : <span>{t('connect')}</span>}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
