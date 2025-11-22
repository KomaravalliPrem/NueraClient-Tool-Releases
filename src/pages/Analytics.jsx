import React, { useState, useEffect, useCallback } from "react";
import BackButton from "../components/BackButton";
import AnalyticsPlot from "../components/AnalyticsPlot"; // Memoized component
import { doToast } from "../utils/toastHelper";
import { FiPlus } from "react-icons/fi"; // ONLY FiPlus needed now (cleanup)
import { useLanguage } from "../contexts/LanguageContext";
import logger from '../utils/logger';

// ⭐ CONSTANT: Maximum number of data points to keep in the frontend state per plot
const MAX_DATA_POINTS = 20; 

const Analytics = () => {
    const { t } = useLanguage();
    const [isApiReady, setIsApiReady] = useState(false);

    const [availableProfiles, setAvailableProfiles] = useState([]);
    const [availableScripts, setAvailableScripts] = useState([]); // List of saved analytics scripts
    const [allSubscriptions, setAllSubscriptions] = useState([]); // All persisted subscriptions

    // State to manage multiple plot configurations
    const [plots, setPlots] = useState([]);

    // Initialize API readiness and fetch static data (profiles, scripts, subscriptions)
    useEffect(() => {
        if (window.api) {
            setIsApiReady(true);
            logger.log("Analytics: window.api is ready.");

            const fetchInitialData = async () => {
                try {
                    const connections = await window.api.getConnections();
                    setAvailableProfiles(connections.map(conn => conn.name));

                    const scripts = await window.api.getMqttScripts();
                    setAvailableScripts(scripts);

                    const subscriptions = await window.api.getPersistedSubscriptions();
                    setAllSubscriptions(subscriptions);

                    const savedPlots = await window.api.getAnalyticsPlots();
                    logger.log("Analytics: Loaded saved plots configurations:", savedPlots);

                    const plotsWithData = await Promise.all(savedPlots.map(async (plot) => {
                        if (plot.profileName && plot.topic) { 
                            try {
                                const scriptToUse = plot.scriptName || ''; 
                                
                                const fetchedData = await window.api.getMqttAnalyticsData(
                                    plot.profileName, 
                                    plot.topic, 
                                    scriptToUse
                                );
                                
                                if (!Array.isArray(fetchedData)) {
                                    console.error(`Analytics: API for plot ${plot.id} did not return an array.`, fetchedData);
                                    doToast.t.error('invalidPlotData', { plot: plot.name || plot.id });
                                    return { ...plot, data: [], dataKeys: [] }; 
                                }
                                
                                const limitedData = fetchedData.slice(-MAX_DATA_POINTS);
                                
                                logger.log(`Analytics: Fetched data for plot ${plot.id} (${plot.profileName}/${plot.topic}/${scriptToUse}):`, limitedData.length, "data points (limited).");

                                const updatedPlot = { ...plot, data: limitedData };
                                
                                // Infer dataKeys based on limitedData
                                if (limitedData.length > 0) { 
                                    if (limitedData[0].data && typeof limitedData[0].data === 'object' && limitedData[0].data !== null) {
                                        updatedPlot.dataKeys = Object.keys(limitedData[0].data);
                                    } else {
                                        updatedPlot.dataKeys = ['value'];
                                    }
                                } else {
                                    updatedPlot.dataKeys = []; 
                                    logger.warn(`Analytics: No data found for plot ${plot.id} (${plot.profileName}/${plot.topic}/${scriptToUse}).`);
                                }
                                return updatedPlot;

                            } catch (error) {
                                console.error(`Analytics: Failed to load data for plot ${plot.id} (${plot.profileName}/${plot.topic}/${plot.scriptName}):`, error);
                                doToast.t.error('failedToLoadPlotData', { plot: plot.name || plot.id });
                                return { ...plot, data: [], dataKeys: [] }; 
                            }
                        }
                        return plot; 
                    }));
                    setPlots(plotsWithData);

                } catch (error) {
                    console.error("Analytics: Failed to fetch initial data for Analytics tab:", error);
                    doToast.t.error('failedToLoadAnalyticsData');
                }
            };
            fetchInitialData();

            return () => {}; // No cleanup needed here - listener is global
        } else {
            logger.warn("Analytics: window.api NOT ready. Retrying...");
        }
    }, []);

    // Separate effect for real-time data listener (persistent across tab switches)
    useEffect(() => {
        if (!window.api || !isApiReady) return;

        // Listen for real-time analytics data updates from main process
        const cleanup = window.api.onMqttAnalyticsDataUpdated((payload) => {
            const { key } = payload || {};
            if (!key) return;

            logger.log("Analytics: Received real-time update for key:", key, payload);
            logger.log("Analytics: Current plots:", plots.map(p => ({ id: p.id, name: p.name, profile: p.profileName, topic: p.topic, script: p.scriptName })));

            // If full dataset provided, replace (limited)
            if (payload.data && Array.isArray(payload.data)) {
                const data = payload.data;
                logger.log("Analytics: Full dataset update for key:", key, "data length:", data.length);
                setPlots(prevPlots => prevPlots.map(plot => {
                    const plotKey = `${plot.profileName}_${plot.topic}_${plot.scriptName || 'raw'}`;
                    const oldKey = `${plot.profileName}_${plot.topic}`;
                    logger.log("Analytics: Checking plot:", plot.name, "plotKey:", plotKey, "oldKey:", oldKey, "received:", key);
                    if (plotKey === key || oldKey === key) {
                        const limitedData = data.slice(-MAX_DATA_POINTS);
                        const updatedPlot = { ...plot, data: limitedData };
                        if (limitedData.length > 0 && (!updatedPlot.dataKeys || updatedPlot.dataKeys.length === 0)) {
                            if (typeof limitedData[0].data === 'object' && limitedData[0].data !== null) {
                                updatedPlot.dataKeys = Object.keys(limitedData[0].data);
                            } else {
                                updatedPlot.dataKeys = ['value'];
                            }
                        } else if (limitedData.length === 0) {
                            updatedPlot.dataKeys = [];
                        }
                        return updatedPlot;
                    }
                    return plot;
                }));
            } else if (payload.dataPoint) {
                // Single-point update: process with each plot's script
                const rawPoint = payload.dataPoint;
                logger.log("Analytics: Raw data point for key:", key, rawPoint);
                
                setPlots(prevPlots => prevPlots.map(plot => {
                    const oldKey = `${plot.profileName}_${plot.topic}`;
                    
                    // Only process if this plot matches the topic (ignore script in key matching for raw data)
                    if (oldKey === key) {
                        logger.log("Analytics: Processing for plot:", plot.name, "with script:", plot.scriptName);
                        
                        // Process raw data with this plot's specific script
                        const processDataWithScript = async () => {
                            try {
                                let processedData;
                                if (plot.scriptName && window.api.runScriptInSandbox) {
                                    // Find the script content
                                    const scriptObj = availableScripts.find(s => s.name === plot.scriptName);
                                    const scriptContent = scriptObj?.scriptContent;
                                    
                                    if (scriptContent && scriptContent.trim()) {
                                        // Run the plot's specific script on the raw data
                                        const result = await window.api.runScriptInSandbox(
                                            scriptContent,
                                            rawPoint.data,
                                            'received',
                                            0
                                        );
                                        processedData = result.success ? result.result : rawPoint.data;
                                    } else {
                                        logger.warn("Analytics: Script content not found for", plot.scriptName);
                                        processedData = rawPoint.data;
                                    }
                                } else {
                                    // No script, use raw data
                                    processedData = rawPoint.data;
                                }
                                
                                const processedPoint = {
                                    ...rawPoint,
                                    data: processedData
                                };
                                
                                // Update this specific plot
                                setPlots(currentPlots => currentPlots.map(p => {
                                    if (p.id === plot.id) {
                                        const existing = Array.isArray(p.data) ? p.data : [];
                                        const appended = [...existing, processedPoint].slice(-MAX_DATA_POINTS);
                                        const updatedPlot = { ...p, data: appended };
                                        
                                        // Update dataKeys based on processed data
                                        if (processedData && typeof processedData === 'object' && processedData !== null) {
                                            updatedPlot.dataKeys = Object.keys(processedData);
                                        } else {
                                            updatedPlot.dataKeys = ['value'];
                                        }
                                        
                                        logger.log("Analytics: Updated plot", plot.name, "with keys:", updatedPlot.dataKeys);
                                        return updatedPlot;
                                    }
                                    return p;
                                }));
                            } catch (error) {
                                console.error("Analytics: Script processing failed for plot", plot.name, error);
                            }
                        };
                        
                        processDataWithScript();
                    }
                    return plot;
                }));
            }
        });

        return () => {
            logger.log("Analytics: Cleaning up real-time listener");
            cleanup();
        };
    }, [isApiReady]);

    // Effect to persist plots whenever the 'plots' state changes
    useEffect(() => {
        if (isApiReady && window.api && plots.length > 0) {
            const savePlots = async () => {
                try {
                    // Only save essential plot configuration, not the large 'data' array
                    const plotsToSave = plots.map(({ data, dataKeys, ...rest }) => rest);
                    await window.api.saveAnalyticsPlots(plotsToSave);
                    logger.log("Analytics: Plot configurations saved:", plotsToSave.length, "plots");
                } catch (error) {
                    console.error("Analytics: Failed to save analytics plot configurations:", error);
                }
            };
            // Debounce saving to avoid too many writes on rapid changes
            const handler = setTimeout(() => {
                savePlots();
            }, 1000); // Save after 1 second of no changes
            return () => clearTimeout(handler);
        }
    }, [plots, isApiReady]); 

    // Function to add a new plot
    const handleAddPlot = () => {
        setPlots(prevPlots => [
            ...prevPlots,
            {
                id: crypto.randomUUID(), 
                type: 'line', 
                profileName: '',
                topic: '',
                scriptName: '',
                name: 'New Plot',
                data: [], 
                dataKeys: [], 
            }
        ]);
        doToast.t.info('newPlotAdded');
    };

    // Function to delete a plot
    const handleDeletePlot = (idToDelete) => {
        setPlots(prevPlots => prevPlots.filter(plot => plot.id !== idToDelete));
        doToast.t.success('plotDeleted');
    };
    
    // Function to update ONLY the plot name synchronously
    const handlePlotNameChange = (id, newName) => {
        setPlots(prevPlots => prevPlots.map(plot => {
            if (plot.id === id) {
                return { ...plot, name: newName }; 
            }
            return plot;
        }));
    };

    // Function to update a plot's configuration (profile, topic, script, type)
    const handlePlotConfigChange = useCallback(async (id, field, value) => {
        setPlots(prevPlots => prevPlots.map(plot => {
            if (plot.id === id) {
                const updatedPlot = { ...plot, [field]: value };

                // If profile, topic, or scriptName changes, re-fetch data
                if (field === 'profileName' || field === 'topic' || field === 'scriptName') {
                    updatedPlot.data = []; // Clear data immediately
                    updatedPlot.dataKeys = []; // Clear dataKeys immediately

                    if (updatedPlot.profileName && updatedPlot.topic && window.api) {
                        // Use an IIFE to await inside useCallback
                        (async () => {
                            try {
                                const scriptToUse = updatedPlot.scriptName || ''; 
                                
                                const fetchedData = await window.api.getMqttAnalyticsData(
                                    updatedPlot.profileName, 
                                    updatedPlot.topic, 
                                    scriptToUse
                                );
                                
                                const limitedData = Array.isArray(fetchedData) ? fetchedData.slice(-MAX_DATA_POINTS) : []; 

                                // Update the state with the new data and keys
                                setPlots(currentPlots => currentPlots.map(p => {
                                    if (p.id === id) {
                                        const newPlotData = { ...p, data: limitedData };
                                        if (limitedData.length > 0) { 
                                            // Infer dataKeys 
                                            if (limitedData[0].data && typeof limitedData[0].data === 'object' && limitedData[0].data !== null) {
                                                newPlotData.dataKeys = Object.keys(limitedData[0].data);
                                            } else {
                                                newPlotData.dataKeys = ['value'];
                                            }
                                            const plotLabel = scriptToUse ? `with script ${scriptToUse}` : 'for raw topic data';
                                            doToast.t.success('plotDataLoaded', { profile: newPlotData.profileName, topic: newPlotData.topic, label: plotLabel });
                                        } else {
                                            newPlotData.dataKeys = [];
                                            doToast.t.info('noPlotDataFound');
                                        }
                                        return newPlotData;
                                    }
                                    return p;
                                }));
                            } catch (error) {
                                console.error(`Analytics: Failed to load data for plot ${id} during config change:`, error);
                                doToast.t.error('failedToLoadPlotDataError', { error: error.message });
                                setPlots(currentPlots => currentPlots.map(p => p.id === id ? { ...p, data: [], dataKeys: [] } : p));
                            }
                        })();
                    } else {
                        updatedPlot.data = [];
                        updatedPlot.dataKeys = [];
                    }
                }
                return updatedPlot;
            }
            return plot;
        }));
    }, []); // availableScripts is no longer needed in the dependency array since we moved the logic out

    return (
        <div className="p-6 bg-gray-100 dark:bg-dark-bg-primary min-h-screen text-gray-900 dark:text-dark-text-primary font-sans transition-colors duration-300">
            <BackButton to="/" label="Back to Dashboard" />
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-purple-700 dark:text-dark-accent-purple">{t('dynamicAnalyticsDashboard')}</h1>
                <div className="flex gap-2 items-center">
                    {/* <button className="bg-purple-600 text-white px-4 py-1 rounded hover:bg-purple-700 shadow-md transition focus:outline-none focus:ring-2 focus:ring-purple-500">Export All</button> */}
                    <button
                        onClick={handleAddPlot}
                        className="bg-green-600 dark:bg-dark-accent-green text-white p-2 rounded-full shadow-md transition hover:bg-green-700 dark:hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 dark:focus:ring-dark-accent-green"
                        title="Add New Plot"
                    >
                        <FiPlus size={20} />
                    </button>
                </div>
            </div>

            {plots.length === 0 && (
                <div className="flex flex-col items-center justify-center h-64 bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm rounded-xl border border-purple-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg transition-colors duration-300">
                    <p className="text-gray-600 dark:text-dark-text-secondary text-lg mb-4">{t('noPlotsAdded')}</p>
                    <button
                        onClick={handleAddPlot}
                        className="bg-purple-600 dark:bg-dark-accent-purple text-white px-6 py-3 rounded-md shadow-lg transition hover:bg-purple-700 dark:hover:bg-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple text-lg"
                    >
                        {t('addFirstPlot')}
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {plots.map(plot => (
                    <AnalyticsPlot
                        key={plot.id} 
                        plot={plot} 
                        availableProfiles={availableProfiles}
                        availableScripts={availableScripts}
                        allSubscriptions={allSubscriptions}
                        handlePlotConfigChange={handlePlotConfigChange} 
                        handleDeletePlot={handleDeletePlot}
                        handlePlotNameChange={handlePlotNameChange}
                    />
                ))}
            </div>
        </div>
    );
};

export default Analytics;
