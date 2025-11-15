import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { doToast } from "../utils/toastHelper";

const Dashboard = () => {
  const navigate = useNavigate();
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
    // console.log("Dashboard: connectionsRef and connectedClientStatesRef updated.");
  }, [connections, connectedClientStates]); // Runs when either state changes

  // Effect to check for window.api readiness and set isApiReady
  useEffect(() => {
    // console.log("Dashboard: Checking window.api readiness...");
    if (window.api) {
      // console.log("Dashboard: window.api IS available. Setting isApiReady to true.");
      setIsApiReady(true);
    } else {
      // console.log("Dashboard: window.api NOT yet available.");
    }
  }, []); // Run once on mount

  // Callback to load all saved connections from Electron Store
  const loadConnections = useCallback(async () => {
    // console.log("Dashboard: loadConnections called.");
    if (window.api && window.api.getConnections) {
      try {
        setIsLoading(true);
        const storedConnections = await window.api.getConnections();
        setConnections(storedConnections || []);
        // console.log("Dashboard: Connections loaded:", storedConnections);
      } catch (error) {
        console.error("Dashboard: Error loading connections:", error);
        setTimeout(() => doToast.error("Failed to load connection profiles."), 0); // Defer toast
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
    // console.log("Dashboard: getInitialConnectedStatus called.");
    if (window.api && window.api.getConnectedClientInfo) {
      try {
        const infoArray = await window.api.getConnectedClientInfo();
        const initialStates = new Map();
        infoArray.forEach((info) => {
          initialStates.set(info.clientId, info);
        });
        setConnectedClientStates(initialStates);
        // console.log("Dashboard: Initial connected states loaded:", initialStates);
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
            console.log("Dashboard: Loaded persisted sort order:", savedSortOrder);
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
    // console.log("Dashboard: Main useEffect triggered. isApiReady:", isApiReady);
    if (isApiReady) {
      // Only call data loading functions once API is ready
      loadConnections();
      getInitialConnectedStatus(); // Call this here to ensure it runs on mount when API is ready

      // Listener for MQTT connection status updates from the main process
      // This listener is set up ONCE when isApiReady becomes true
      const handleMqttStatus = (status, message, receivedClientId, receivedProfileName) => {
        // console.log(`--- handleMqttStatus Triggered ---`);
        // console.log(`Status: ${status}, Message: ${message}, Received Client ID: ${receivedClientId}, Received Profile Name: ${receivedProfileName}`);
        // console.log(`Current 'connections' state in handler closure (via ref):`, connectionsRef.current.map(c => c.name));
        // console.log(`Current 'connectedClientStates' before update:`, Array.from(connectedClientStatesRef.current.keys())); // Use ref here

        // Use the functional update form of setState to get the latest state
        setConnectedClientStates((prevStates) => {
          const newStates = new Map(prevStates); // Create a new Map for immutability

          const matchingConnection = connectionsRef.current.find(
            // Use ref for connections
            (conn) => conn.name === receivedProfileName
          );

          const clientIdToUse = receivedClientId;

          // console.log(`Client ID to Use for Map operation:`, clientIdToUse);
          // console.log(`Profile Name to Use for Map operation:`, receivedProfileName);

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
            setTimeout(
              () => doToast.success(message || `✅ MQTT Connected: ${receivedProfileName}!`),
              0
            ); // Defer toast
            newStates.set(clientIdToUse, {
              clientId: clientIdToUse,
              profileName: receivedProfileName,
              name: matchingConnection?.name || receivedProfileName, // Ensure name is passed
              host: matchingConnection?.host, // Ensure host is passed
              port: matchingConnection?.port, // Ensure port is passed
              // Potentially add other connection details if needed in the connected state
            });
            // console.log(`Dashboard: SET - Client ${clientIdToUse} (Profile: ${receivedProfileName}) marked as connected.`);
          } else if (status === "error" || status === "closed" || status === "disconnected") {
            // Defer toast notification
            setTimeout(
              () => doToast.warning(message || `Connection closed/disconnected for ${receivedProfileName}.`),
              0
            ); // Defer toast
            newStates.delete(clientIdToUse);
            // console.log(`Dashboard: DELETE - Client ${clientIdToUse} (Profile: ${receivedProfileName}) removed.`);
          } else if (status === "reconnecting") {
            // Handle reconnecting status if needed
            setTimeout(
              () => doToast.info(message || `Attempting to reconnect ${receivedProfileName}...`),
              0
            ); // Defer toast
            // No change to connectedClientStates needed for reconnecting, as it's still "active"
          }
          // console.log(`Dashboard: 'connectedClientStates' after update attempt:`, Array.from(newStates.keys()));
          return newStates;
        });
      };

      // Only set up the listener if window.api.onMqttConnectStatus is confirmed available
      // console.log("DEBUG: Listener Setup - window.api.onMqttConnectStatus available?", !!(window.api && window.api.onMqttConnectStatus));
      if (window.api && window.api.onMqttConnectStatus) {
        const cleanup = window.api.onMqttConnectStatus(handleMqttStatus);
        return () => {
          // console.log("Dashboard: Cleaning up MQTT status listener.");
          if (cleanup) cleanup();
        };
      } else {
        console.error(
          "Dashboard: Electron API for onMqttConnectStatus not available for listener setup (isApiReady is true)."
        );
        setTimeout(
          () =>
            doToast.error(
              "Electron API for MQTT connection/disconnection not available. Please restart application."
            ),
          0
        ); // Defer toast
      }
    } else {
      // console.log("Dashboard: Deferring initial data load and listener setup until API is ready.");
    }
  }, [isApiReady, loadConnections, getInitialConnectedStatus]); // Dependencies: only re-run if isApiReady changes or these callbacks change

  const _handleDisconnectSpecific = useCallback(
    async (clientId) => {
      // console.log(`Dashboard: Requesting disconnect for client ID: ${clientId}`);
      if (!isApiReady) {
        console.warn("Dashboard: Skipping disconnectSpecific, API not ready.");
        return;
      }

      if (!window.api || !window.api.mqttDisconnectClient) {
        setTimeout(() => doToast.error("Electron API for MQTT disconnection not available."), 0); // Defer toast
        console.error("Dashboard: Electron API for mqttDisconnectClient not available.");
        return;
      }
      setTimeout(() => doToast.info(`Initiating disconnection for ${clientId}...`), 0); // Defer toast
      window.api.mqttDisconnectClient(clientId);
      // Optimistic update - this will be confirmed by the mqtt-connect-status listener
      setConnectedClientStates((prevStates) => {
        const newStates = new Map(prevStates);
        newStates.delete(clientId);
        // console.log(`Dashboard: Optimistically DELETE - Client ${clientId} removed from states. New states:`, Array.from(newStates.keys()));
        return newStates;
      });
    },
    [isApiReady]
  );

  const handleConnect = useCallback(
    async (connectionToConnect) => {
      // console.log(`Dashboard: handleConnect called for profile: ${connectionToConnect.name}`);
      if (!isApiReady) {
        console.warn("Dashboard: Skipping connect, API not ready.");
        return;
      }

      if (!window.api || !window.api.mqttConnect || !window.api.mqttDisconnectProfile) {
        setTimeout(
          () => doToast.error("Electron API for MQTT connection/disconnection not available."),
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
        // console.log(`Dashboard: Profile '${connectionToConnect.name}' has active clients. Initiating profile-wide disconnect.`);
        await window.api.mqttDisconnectProfile(connectionToConnect.name);
        setTimeout(
          () => doToast.info(`Active connections for profile '${connectionToConnect.name}' disconnected before deletion.`),
          0
        ); // Defer toast
        return;
      }

      setTimeout(
        () => doToast.info(`Attempting to connect to ${connectionToConnect.name || connectionToConnect.host}...`),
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
      // console.log(`Dashboard: handleDelete called for ID: ${idToDelete}`);
      if (!isApiReady) {
        console.warn("Dashboard: Skipping delete, API not ready.");
        return;
      }

      if (!window.api || !window.api.deleteConnection || !window.api.getConnections) {
        setTimeout(() => doToast.error("Electron API for deletion not available."), 0); // Defer toast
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
            () => doToast.info(`Active connections for profile '${connectionToDelete.name}' disconnected before deletion.`),
            0
          );
        }
      }

      try {
        // MODIFIED: Pass ID to deleteConnection
        await window.api.deleteConnection(idToDelete);
        setTimeout(() => doToast.success("✅ Connection profile deleted!"), 0);
        loadConnections();
        getInitialConnectedStatus();
      } catch (error) {
        console.error("Dashboard: Error deleting connection:", error);
        setTimeout(() => doToast.error("Failed to delete connection profile."), 0);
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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-white to-[#fdf6f9] px-4">
        <p className="text-xl text-slate-600">Loading connections...</p>
      </div>
    );
  }

  if (connections.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-white to-[#fdf6f9] px-4">
        <div className="flex flex-col items-center justify-center text-center space-y-6 w-full max-w-md -translate-y-10">
          <h1 className="text-3xl font-bold text-slate-800">Welcome to MQTT View</h1>
          <p className="text-slate-600">
            Start by creating your first MQTT connection profile to explore real-time message
            exchange, device testing, or IoT debugging efforts.
          </p>
          <button
            onClick={() => navigate("/connections")}
            className="flex items-center justify-center gap-2 bg-slack-primary text-white px-6 py-3 rounded-lg hover:bg-slack-hover transition-all duration-200 shadow-md hover:shadow-lg"
          >
            <Plus size={18} /> Create New Profile
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-gradient-to-br from-white to-[#fdf6f9] min-h-screen">
      <div className="bg-white p-6 rounded-xl shadow-md flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 mb-1">Saved Connection Profiles</h1>
          <p className="text-sm text-slate-500">
            Manage your saved MQTT broker connection profiles. Connect, edit, or delete them from
            here.
          </p>
        </div>
        <button
          onClick={() => navigate("/connections")}
          className="flex items-center gap-2 bg-slack-primary text-white px-5 py-2 rounded-lg hover:bg-slack-hover shadow-md hover:shadow-lg"
        >
          <Plus size={18} /> Add New Profile
        </button>
      </div>

      <div className="flex justify-between items-center flex-wrap gap-4">
        <input
          type="text"
          placeholder="Search profiles..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input w-full sm:w-1/2 border border-gray-300 px-3 py-1.5 rounded text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent"
        />
        {/* ⭐ MODIFIED: Sort dropdown with creation order option */}
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)} // This will now trigger the useEffect to save
          className="px-3 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
        >
          <option value="created-desc">Sort by Creation (Newest First)</option>
          <option value="created-asc">Sort by Creation (Oldest First)</option>
          <option value="name-asc">Sort by Name (A-Z)</option>
          <option value="name-desc">Sort by Name (Z-A)</option>
        </select>
      </div>

      {sortedAndFilteredConnections.length === 0 ? (
        <p className="text-center text-gray-500 mt-8">No matching connections found.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg shadow-md border border-gray-200">
          <table className="min-w-full bg-white">
            <thead>
              <tr className="bg-gray-100 text-left text-gray-600 text-sm uppercase">
                <th className="px-6 py-3 rounded-tl-lg">Name</th>
                <th className="px-6 py-3">Host</th>
                <th className="px-6 py-3">Port</th>
                <th className="px-6 py-3 text-center rounded-tr-lg">Actions</th>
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
                    className="border-t odd:bg-white even:bg-gray-50 hover:bg-slate-50 transition"
                  >
                    <td className="px-6 py-4 font-medium text-slate-800">
                      {conn.name || "Unnamed"}
                    </td>
                    <td className="px-6 py-4 text-slate-700">{conn.host}</td>
                    <td className="px-6 py-4 text-slate-700">{conn.port}</td>
                    <td className="px-6 py-4 flex gap-3 justify-center">
                      <button
                        onClick={() =>
                          navigate("/connections", { state: { editId: conn.id } })
                        }
                        className="text-indigo-500 hover:text-indigo-700 p-1 rounded-md hover:bg-indigo-50 transition-colors duration-200"
                        title="Edit"
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        onClick={() => handleDelete(conn.id)}
                        className="text-red-500 hover:text-red-700 p-1 rounded-md hover:bg-red-50 transition-colors duration-200"
                        title="Delete"
                      >
                        <Trash2 size={18} />
                      </button>
                      <button
                        onClick={() => handleConnect(conn)}
                        className={`font-semibold px-3 py-1 rounded-md transition-colors duration-200 flex items-center gap-1
                           ${
                             isProfileConnected
                               ? "bg-red-100 text-red-700 hover:bg-red-200"
                               : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                           }`}
                        title={
                          isProfileConnected
                            ? "Disconnect all active clients for this broker profile"
                            : "Connect a new client to this broker profile"
                        }
                      >
                        {isProfileConnected ? <span>Disconnect</span> : <span>Connect</span>}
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

