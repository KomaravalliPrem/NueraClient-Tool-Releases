// src/pages/Subscribe.jsx

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { doToast } from '../utils/toastHelper';
import { useLanguage } from '../contexts/LanguageContext';
import { Plus, Pencil, Trash2, Search, Download, Trash, RefreshCcw } from 'lucide-react';
import Prism from 'prismjs';

// Corrected PrismJS theme import: use direct import for CSS files
import 'prismjs/themes/prism-okaidia.css'; // A vibrant dark theme (okaidia) - This will be overridden by custom styles
import 'prismjs/plugins/line-numbers/prism-line-numbers.css'; // For line numbers in code blocks

// Import only necessary PrismJS components to avoid resolution issues
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-markdown';
import 'prismjs/components/prism-css'; // Added for CSS highlighting if needed
import 'prismjs/components/prism-javascript'; // Added for JS highlighting if needed
import 'prismjs/components/prism-markup'; // For HTML/XML, useful for generic markup highlighting


// Utility function to format timestamp
const formatTimestamp = (isoString) => {
    if (!isoString) return 'N/A';
    try {
        const date = new Date(isoString);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }) + '.' + date.getMilliseconds().toString().padStart(3, '0');
    } catch (e) {
        console.error("Error formatting timestamp:", e);
        return isoString; // Return original if parsing fails
    }
};


const Subscribe = () => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [isApiReady, setIsApiReady] = useState(false);
    const [connections, setConnections] = useState([]); // All saved connections
    const [savedSubscriptions, setSavedSubscriptions] = useState([]); // All configured/saved subscriptions (from Electron Store)
    const [activeSubscriptions, setActiveSubscriptions] = useState([]); // Subscriptions currently active on the broker (live state from MQTT_Service)
    const [messages, setMessages] = useState({}); // Stores messages grouped by profileName_topic
    const [selectedSubscription, setSelectedSubscription] = useState(null); // The subscription currently being viewed/edited
    const [isSubscribing, setIsSubscribing] = useState(false); // For add/edit subscription modal
    const [subTopic, setSubTopic] = useState('');
    const [subQos, setSubQos] = useState('0'); // Kept as string for select input
    const [subProfileName, setSubProfileName] = useState('');
    const [connectedClients, setConnectedClients] = useState(new Map()); // Map to store connected client info (profileName -> {profileName, clientId})
    const [autoScroll, setAutoScroll] = useState(true); // State for auto-scroll checkbox
    const messagesEndRef = useRef(null); // Ref for auto-scrolling
    const [messageSearchTerm, setMessageSearchTerm] = useState(''); // State for message search/filter
    const [messageFilterFormat, setMessageFilterFormat] = useState('All Messages'); // State for message format filter

    // --- Modals State ---
    const [showAddEditModal, setShowAddEditModal] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false); // True if editing existing subscription
    const [originalSubTopic, setOriginalSubTopic] = useState(''); // Store original topic for edit mode
    const [originalSubProfileName, setOriginalSubProfileName] = useState(''); // Store original profile name for edit mode

    const [showClearMessagesConfirmModal, setShowClearMessagesConfirmModal] = useState(false);
    const [clearScope, setClearScope] = useState('current'); // 'current' or 'all'

    // State for delete confirmation modal
    const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
    const [subscriptionToDelete, setSubscriptionToDelete] = useState(null);


    // Effect to check for window.api readiness
    useEffect(() => {
        if (window.api) {
            setIsApiReady(true);
        } else {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
        }
    }, []);

    // Load initial data (connections, persisted subscriptions, connected client info, persisted messages)
    const loadInitialData = useCallback(async () => {
        if (!isApiReady || !window.api) {
            console.warn("View: API not ready for initial data load.");
            return;
        }
        try {
            const [storedConnections, persistedSubs, connectedInfoArray, persistedMessagesMap, liveBrokerSubs] = await Promise.all([
                window.api.getConnections(),
                window.api.getPersistedSubscriptions(), // Fetch all saved subscriptions
                window.api.getConnectedClientInfo(),
                window.api.getPersistedMessages(), // Fetch all persisted messages
                window.api.getLiveSubscriptions(), // Get currently active subscriptions from MQTT_Service memory
            ]);

            setConnections(storedConnections || []);

            const initialClientStates = new Map();
            connectedInfoArray.forEach(info => {
                initialClientStates.set(info.profileName, { profileName: info.profileName, clientId: info.clientId });
            });
            setConnectedClients(initialClientStates);

            // Set persisted messages
            if (persistedMessagesMap) {
                setMessages(persistedMessagesMap);
            }

            // Update savedSubscriptions and activeSubscriptions based on persisted data and live broker state
            setSavedSubscriptions(persistedSubs || []);

            // Set activeSubscriptions based on what the broker reports as active through MQTT_Service
            // This is crucial for the toggle button's correct state.
            setActiveSubscriptions(liveBrokerSubs || []);

            // ⭐ NEW: Check user settings for autoResubscribe before auto-loading subscriptions
            const userSettings = await window.api.getUserSettings();
            const shouldAutoResubscribe = userSettings?.autoResubscribe !== false; // Default to true
            
            console.log('[Subscribe.jsx] loadInitialData: shouldAutoResubscribe =', shouldAutoResubscribe); // ⭐ DEBUG

            // Attempt to subscribe to these restored topics IF they are listed as *persisted* and the profile is *connected*
            // This ensures that topics saved by the user are re-subscribed upon app launch/reconnection (if autoResubscribe enabled)
            if (shouldAutoResubscribe) {
                console.log('[Subscribe.jsx] loadInitialData: Auto-resubscribe ENABLED - Re-subscribing to persisted topics'); // ⭐ DEBUG
                persistedSubs.forEach(sub => {
                    if (initialClientStates.has(sub.profileName)) {
                        // Check if it's NOT already live subscribed (to avoid redundant subscribe calls on app start if already active)
                        const isAlreadyLiveSubscribed = liveBrokerSubs.some(
                            (liveSub) => liveSub.profileName === sub.profileName && liveSub.topic === sub.topic
                        );
                        if (!isAlreadyLiveSubscribed) {
                            window.api.mqttSubscribe(sub.profileName, sub.topic, sub.qos, sub.options || {});
                        }
                    }
                });
            } else {
                console.log('[Subscribe.jsx] loadInitialData: Auto-resubscribe DISABLED - Skipping auto-subscription on load'); // ⭐ DEBUG
            }

        } catch (error) {
            console.error("View: Error loading initial data:", error);
            setTimeout(() => doToast.t.error('failedToLoadInitialData'), 0);
        }
    }, [isApiReady]);


    // Effect for initial data load (runs only once after API is ready)
    useEffect(() => {
        if (isApiReady) {
            loadInitialData();
        }
    }, [isApiReady, loadInitialData]);

    // Effect to handle component mount/unmount and visibility changes
    useEffect(() => {
        let isComponentMounted = true;

        const handleVisibilityChange = async () => {
            if (!document.hidden && isApiReady && window.api && isComponentMounted) {
                // Reload messages when tab becomes visible
                try {
                    const persistedMessages = await window.api.getPersistedMessages();
                    if (persistedMessages && isComponentMounted) {
                        setMessages(persistedMessages);
                    }
                } catch (error) {
                    console.error("Error reloading messages:", error);
                }
            }
        };

        // Initial load
        handleVisibilityChange();

        // Set up visibility change listener
        document.addEventListener('visibilitychange', handleVisibilityChange);

        // Cleanup function
        return () => {
            isComponentMounted = false;
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [isApiReady]);


    // Handlers wrapped in useCallback to prevent unnecessary re-creation
    const handleMqttStatus = useCallback((status, message, clientId, profileName) => {
        setConnectedClients(prevStates => {
            const newStates = new Map(prevStates);
            if (status === 'success') {
                const wasPreviouslyConnected = prevStates.has(profileName); // Check if profile was already in connectedClients

                // Only show success toast if it's a new connection, not just a status update
                if (!wasPreviouslyConnected) {
                    // Removed toast for connection success here as well, per new request.
                    // setTimeout(() => doToast.success(message || `✅ Connected: ${profileName}!`), 0);
                }
                newStates.set(profileName, { clientId, profileName });

                // ⭐ NEW: Check user settings for autoResubscribe before re-subscribing
                // Only re-subscribe saved subscriptions if autoResubscribe is enabled
                (async () => {
                    try {
                        const userSettings = await window.api.getUserSettings();
                        const shouldAutoResubscribe = userSettings?.autoResubscribe !== false; // Default to true
                        
                        console.log('[Subscribe.jsx] handleMqttStatus: shouldAutoResubscribe =', shouldAutoResubscribe); // ⭐ DEBUG
                        
                        if (shouldAutoResubscribe && !wasPreviouslyConnected) {
                            // Find all saved subscriptions for this profile
                            const subsToResubscribe = savedSubscriptions.filter(s => s.profileName === profileName);
                            console.log(`[Subscribe.jsx] Auto-resubscribe ENABLED: Resubscribing to ${subsToResubscribe.length} topic(s) for profile ${profileName}`); // ⭐ DEBUG
                            subsToResubscribe.forEach(sub => {
                                window.api.mqttSubscribe(sub.profileName, sub.topic, sub.qos, sub.options || {});
                            });
                        } else if (!shouldAutoResubscribe) {
                            console.log(`[Subscribe.jsx] Auto-resubscribe DISABLED: Skipping automatic re-subscription for profile ${profileName}`); // ⭐ DEBUG
                        }
                    } catch (error) {
                        console.error('[Subscribe.jsx] Error checking autoResubscribe setting:', error);
                        // Fallback: re-subscribe anyway if there's an error fetching settings
                        if (!wasPreviouslyConnected) {
                            const subsToResubscribe = savedSubscriptions.filter(s => s.profileName === profileName);
                            subsToResubscribe.forEach(sub => {
                                window.api.mqttSubscribe(sub.profileName, sub.topic, sub.qos, sub.options || {});
                            });
                        }
                    }
                })();
            } else if (status === 'error' || status === 'closed' || status === 'disconnected') {
                setTimeout(() => doToast.warning(message || `Connection closed/disconnected for ${profileName}.`), 0);
                newStates.delete(profileName);
            }
            return newStates;
        });
    }, [savedSubscriptions]);


    // Function for scrolling to bottom of message list
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    // Listener for MQTT message updates (supports both { key, message } and direct message objects)
    const handleMqttMessagesUpdated = useCallback((incoming) => {
        // incoming may be: { key: 'profile_topic', message: { ... } } OR a direct message object
        let messageObj = incoming && incoming.message ? incoming.message : incoming;
        let profileName = messageObj && messageObj.profileName;
        let topic = messageObj && messageObj.topic;

        // If profile/topic missing but 'incoming.key' exists, derive them from the key
        if ((!profileName || !topic) && incoming && incoming.key) {
            const parts = String(incoming.key).split('_');
            profileName = profileName || parts.shift();
            topic = topic || parts.join('_');
        }

        // Defensive: if still missing, skip processing
        if (!profileName || !topic) {
            console.warn('View: Received mqtt message with missing profileName/topic, ignoring.', incoming);
            return;
        }

        const key = `${profileName}_${topic}`;

        // Normalize the message object safely
        const normalizedMessage = {
            profileName,
            topic,
            payload: messageObj && messageObj.payload != null ? String(messageObj.payload) : '',
            qos: messageObj && (messageObj.qos !== undefined ? messageObj.qos : messageObj.qos),
            retain: messageObj && (messageObj.retain !== undefined ? messageObj.retain : false),
            timestamp: (messageObj && (messageObj.timestamp || messageObj.ts)) || new Date().toISOString(),
            format: (messageObj && messageObj.format) || 'Plain Text',
            // copy any other fields if present
            ...(messageObj || {})
        };

        setMessages(prevMessages => {
            // Get existing messages for this topic or initialize empty array
            const existingMessages = prevMessages[key] || [];
            const newMessages = {
                ...prevMessages,
                [key]: [...existingMessages, normalizedMessage]
            };

            // NOTE: main process already persists raw messages; frontend does not need to persist here.
            return newMessages;
        });

        // Handle auto-scroll
        if (autoScroll && selectedSubscription && `${selectedSubscription.profileName}_${selectedSubscription.topic}` === key) {
            requestAnimationFrame(scrollToBottom);
        }
    }, [autoScroll, selectedSubscription]);
    // Listener for subscription added events (from main.js/MQTT_Service.js)
    // This updates the `activeSubscriptions` state which drives the UI toggle.
    const handleSubscriptionAdded = useCallback((subDetails) => {
        setActiveSubscriptions(prevActiveSubs => {
            // Only add to activeSubscriptions if it's not already there
            const exists = prevActiveSubs.some(s => s.profileName === subDetails.profileName && s.topic === subDetails.topic);
            if (!exists) {
                return [...prevActiveSubs, subDetails];
            }
            return prevActiveSubs;
        });
    }, []);


    // Listener for subscription removed events (from main.js/MQTT_Service.js)
    // This updates the `activeSubscriptions` state which drives the UI toggle.
    const handleSubscriptionRemoved = useCallback((subDetails) => {
        setActiveSubscriptions(prevActiveSubs => {
            const updatedSubs = prevActiveSubs.filter(s => !(s.profileName === subDetails.profileName && s.topic === subDetails.topic));
            return updatedSubs;
        });
    }, []);

    // Listener for general subscription status (success/error from MQTT_Service)
    const handleMqttSubscriptionStatus = useCallback(() => {
        // No toast messages here, as per user's request.
        // This is primarily for logging or if specific non-toast UI feedback is needed.
    }, []);


    // Effect for setting up and tearing down IPC listeners
    useEffect(() => {
        if (isApiReady && window.api) {
            const cleanupMqttStatus = window.api.onMqttConnectStatus(handleMqttStatus);
            const cleanupMqttMessagesUpdate = window.api.onNewMqttMessage(handleMqttMessagesUpdated);
            const cleanupSubAdded = window.api.onMqttSubscriptionAdded(handleSubscriptionAdded);
            const cleanupSubRemoved = window.api.onMqttSubscriptionRemoved(handleSubscriptionRemoved);
            const cleanupMqttSubStatus = window.api.onMqttSubscriptionStatus(handleMqttSubscriptionStatus);

            // Load initial messages on mount
            if (window.api.getPersistedMessages) {
                window.api.getPersistedMessages().then(messagesMap => {
                    if (messagesMap) {
                        setMessages(messagesMap);
                    }
                }).catch(err => console.error("Error loading persisted messages:", err));
            }

            return () => {
                if (cleanupMqttStatus) cleanupMqttStatus();
                if (cleanupMqttMessagesUpdate) cleanupMqttMessagesUpdate();
                if (cleanupSubAdded) cleanupSubAdded();
                if (cleanupSubRemoved) cleanupSubRemoved();
                if (cleanupMqttSubStatus) cleanupMqttSubStatus();
            };
        }
    }, [isApiReady, handleMqttStatus, handleMqttMessagesUpdated, handleSubscriptionAdded, handleSubscriptionRemoved, handleMqttSubscriptionStatus]);


    // Scroll to bottom of messages whenever messages change and autoScroll is true
    useEffect(() => {
        if (autoScroll && messagesEndRef.current) {
            scrollToBottom();
        }
    }, [messages, autoScroll, selectedSubscription]);

    // --- Subscription Management Handlers ---

    // Opens the Add/Edit Subscription Modal
    const handleAddSubscriptionClick = () => {
        if (connections.length === 0) {
            setTimeout(() => doToast.t.warning('addConnectionProfilesFirst'), 0);
            return;
        }
        setIsSubscribing(false); // Not actively subscribing yet
        setIsEditMode(false);
        setSelectedSubscription(null);
        setSubProfileName(''); // Clear selected profile for new subscription
        setOriginalSubProfileName(''); // Clear original profile name
        if (connections.length > 0) {
            // Pre-select the first connected profile if available, otherwise just first profile
            const firstConnectedProfile = connections.find(conn => connectedClients.has(conn.name));
            setSubProfileName(firstConnectedProfile ? firstConnectedProfile.name : connections[0].name);
        }
        setSubTopic('');
        setSubQos('0');
        setShowAddEditModal(true);
    };

    // Handler for editing an existing subscription
    const handleEditSubscriptionClick = (subscription) => {
        setIsEditMode(true);
        setSelectedSubscription(subscription);
        setOriginalSubTopic(subscription.topic); // Store original topic
        setOriginalSubProfileName(subscription.profileName); // Store original profile name
        setSubProfileName(subscription.profileName);
        setSubTopic(subscription.topic);
        setSubQos(String(subscription.qos));
        setShowAddEditModal(true);
    };

    // Handles submitting the Add/Edit Subscription form (saves to persisted list, attempts live subscribe)
    const handleSubmitSubscription = async () => {
        if (!isApiReady || !window.api.saveSubscription || !window.api.mqttSubscribe || !window.api.mqttUnsubscribe || !window.api.deletePersistedSubscription) {
            setTimeout(() => doToast.error("Electron API for managing subscriptions not available."), 0);
            return;
        }

        if (!subProfileName.trim() || !subTopic.trim()) {
            setTimeout(() => doToast.t.error('profileNameAndTopicRequired'), 0);
            return;
        }

        // Allow saving even if disconnected, but show warning
        const isProfileConnected = connectedClients.has(subProfileName);
        if (!isProfileConnected) {
            setTimeout(() => doToast.t.warning('profileNotConnectedSubscriptionSaved', { profile: subProfileName }), 0);
        }

        setIsSubscribing(true); // Indicate that a subscription attempt is in progress

        try {
            // Ensure valid QoS value (0, 1, or 2), default to 0 if undefined or invalid
            const qosValue = subQos !== undefined && subQos !== '' ? parseInt(subQos, 10) : 0;
            if (![0, 1, 2].includes(qosValue)) {
                console.warn(`Invalid QoS value ${qosValue}, defaulting to 0`);
            }
            const finalQoS = [0, 1, 2].includes(qosValue) ? qosValue : 0;
            const newSubscription = { profileName: subProfileName, topic: subTopic, qos: finalQoS, options: {} };

            // Handle edit mode where topic OR profile might change (unsubscribe old, then add new)
            if (isEditMode) {
                const oldSubscription = { profileName: originalSubProfileName, topic: originalSubTopic };
                // Check if profile or topic has changed
                if (oldSubscription.profileName !== newSubscription.profileName || oldSubscription.topic !== newSubscription.topic) {
                    // Unsubscribe from the old topic on the broker if it was active
                    const wasOldTopicActive = activeSubscriptions.some(s => s.profileName === oldSubscription.profileName && s.topic === oldSubscription.topic);
                    if (wasOldTopicActive) {
                        await window.api.mqttUnsubscribe(oldSubscription.profileName, oldSubscription.topic);
                    }
                    // Delete the old subscription entry from persistent storage
                    await window.api.deletePersistedSubscription(oldSubscription);
                    // Also clear messages for the old topic
                    await window.api.clearPersistedMessagesForTopic(oldSubscription.profileName, oldSubscription.topic);
                    setMessages(prevMessages => {
                        const updatedMessages = { ...prevMessages };
                        delete updatedMessages[`${oldSubscription.profileName}_${oldSubscription.topic}`];
                        return updatedMessages;
                    });
                }
            }

            // Save or update the subscription in Electron Store (persisted)
            await window.api.saveSubscription(newSubscription);
            setTimeout(() => doToast.t.success('subscriptionConfigSaved', { topic: newSubscription.topic }), 0);

            // ⭐ MODIFIED: Update savedSubscriptions state in UI
            setSavedSubscriptions(prevSubs => {
                let updatedSubs = prevSubs;

                // If in edit mode, first remove the old version of the subscription from the state
                if (isEditMode) {
                    updatedSubs = prevSubs.filter(
                        s => !(s.profileName === originalSubProfileName && s.topic === originalSubTopic)
                    );
                }

                // Now, add the new/updated subscription.
                // This covers new subscriptions, and edited subscriptions (where old was removed).
                return [...updatedSubs, newSubscription];
            });


            // Attempt to subscribe to the new/updated topic on the broker immediately IF connected
            if (isProfileConnected) {
                window.api.mqttSubscribe(newSubscription.profileName, newSubscription.topic, newSubscription.qos, newSubscription.options || {});
                // The handleSubscriptionAdded IPC will update activeSubscriptions state
            }


            setShowAddEditModal(false);
        } catch (error) {
            console.error("View: Error managing subscription:", error);
            setTimeout(() => doToast.t.error('failedToManageSubscription', { error: error.message }), 0);
        } finally {
            setIsSubscribing(false);
        }
    };

    // Handles unsubscribing from a topic (broker-level unsubscribe)
    // This function will NOT remove the subscription from saved list, only from active broker list
    const handleUnsubscribeFromBroker = async (profileName, topic) => {
        if (!isApiReady || !window.api.mqttUnsubscribe) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            return;
        }
        try {
            await window.api.mqttUnsubscribe(profileName, topic);
            // The main process will trigger 'mqtt-subscription-removed' which updates activeSubscriptions
        } catch (error) {
            console.error("View: Error unsubscribing from broker:", error);
            setTimeout(() => doToast.t.error('failedToUnsubscribe', { error: error.message }), 0);
        }
    };

    // Handles Toggling Subscribe/Unsubscribe state (button click)
    const handleToggleSubscribe = async (profileName, topic, qos, options) => {
        if (!isApiReady || !window.api.mqttSubscribe || !window.api.mqttUnsubscribe) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            return;
        }

        const isProfileConnected = connectedClients.has(profileName);
        if (!isProfileConnected) {
            setTimeout(() => doToast.t.error('profileNotConnectedPleaseConnect', { profile: profileName }), 0);
            return;
        }

        const isCurrentlySubscribed = activeSubscriptions.some(
            (sub) => sub.profileName === profileName && sub.topic === topic
        );

        if (isCurrentlySubscribed) {
            // If currently subscribed, unsubscribe from broker
            // Removed toast for unsubscribe here
            await handleUnsubscribeFromBroker(profileName, topic);
        } else {
            // If not currently subscribed, subscribe to broker
            // Removed toast for subscribe here
            window.api.mqttSubscribe(profileName, topic, qos, options || {});
            // The main process will trigger 'mqtt-subscription-added' which updates activeSubscriptions
        }
    };

    // Function to initiate delete confirmation
    const handleDeleteSubscriptionConfigurationClick = (subscription) => {
        setSubscriptionToDelete(subscription);
        setShowDeleteConfirmModal(true);
    };

    // Function to confirm and execute deletion
    const handleConfirmDeleteSubscription = async () => {
        if (!subscriptionToDelete) {
            setShowDeleteConfirmModal(false);
            return;
        }

        if (!isApiReady || !window.api.deletePersistedSubscription || !window.api.mqttUnsubscribe || !window.api.clearPersistedMessagesForTopic) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            setShowDeleteConfirmModal(false);
            return;
        }

        const { profileName, topic } = subscriptionToDelete;

        try {
            // First, unsubscribe from the broker if it's currently active
            const isCurrentlySubscribed = activeSubscriptions.some(
                (sub) => sub.profileName === profileName && sub.topic === topic
            );
            if (isCurrentlySubscribed) {
                await handleUnsubscribeFromBroker(profileName, topic);
            }

            // Then, delete the subscription from persistent storage
            await window.api.deletePersistedSubscription(subscriptionToDelete);
            setTimeout(() => doToast.t.success('subscriptionConfigDeleted', { topic }), 0);

            // Update UI states: remove from savedSubscriptions
            setSavedSubscriptions(prevSubs => prevSubs.filter(s => !(s.profileName === profileName && s.topic === topic)));

            // Also clear messages for this specific topic from the UI state and Electron Store
            await window.api.clearPersistedMessagesForTopic(profileName, topic);
            setMessages(prevMessages => {
                const updatedMessages = { ...prevMessages };
                delete updatedMessages[`${profileName}_${topic}`];
                return updatedMessages;
            });

            // If the deleted subscription was selected, clear selection
            if (selectedSubscription && selectedSubscription.profileName === profileName && selectedSubscription.topic === topic) {
                setSelectedSubscription(null);
            }

        } catch (error) {
            console.error("View: Error deleting subscription configuration:", error);
            setTimeout(() => doToast.t.error('failedToDeleteSubscription', { error: error.message }), 0);
        } finally {
            setShowDeleteConfirmModal(false);
            setSubscriptionToDelete(null); // Clear the subscription to delete
        }
    };


    // --- Message Management Handlers ---

    // Handles downloading messages
    const handleDownloadMessages = () => {
        // Filter messages based on selected subscription or all messages
        let messagesToDownload = [];
        if (selectedSubscription) {
            const key = `${selectedSubscription.profileName}_${selectedSubscription.topic}`;
            messagesToDownload = messages[key] || [];
        } else {
            // Aggregate all messages if no specific subscription is selected
            // This might cause performance issues if there are many topics with many messages.
            // Consider limiting this 'all messages' view or optimizing.
            Object.values(messages).forEach(topicMessages => {
                messagesToDownload = messagesToDownload.concat(topicMessages);
            }
            );
        }

        if (messagesToDownload.length === 0) {
            setTimeout(() => doToast.t.info('noMessagesToDownload'), 0);
            return;
        }

        // Convert messages to a readable format (e.g., JSON string)
        const dataStr = JSON.stringify(messagesToDownload, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = selectedSubscription
            ? `${selectedSubscription.profileName}_${selectedSubscription.topic}_messages.json`
            : `all_mqtt_messages.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setTimeout(() => doToast.t.success('messagesDownloaded'), 0);
    };

    // Clears messages (opens confirmation modal)
    const handleClearMessages = (scope) => {
        setClearScope(scope);
        setShowClearMessagesConfirmModal(true);
    };

    // Confirms and executes clearing messages
    const handleConfirmClearMessages = async () => {
        if (!isApiReady || (!window.api.clearPersistedMessagesForTopic && !window.api.clearAllPersistedMessages)) {
            setTimeout(() => doToast.t.error('electronApiNotAvailable'), 0);
            setShowClearMessagesConfirmModal(false);
            return;
        }

        try {
            if (clearScope === 'current' && selectedSubscription) {
                const { profileName, topic } = selectedSubscription;
                await window.api.clearPersistedMessagesForTopic(profileName, topic);
                setMessages(prevMessages => {
                    const updatedMessages = { ...prevMessages };
                    delete updatedMessages[`${profileName}_${topic}`];
                    return updatedMessages;
                });
                setTimeout(() => doToast.t.success('clearedMessagesForTopic', { profile: profileName, topic }), 0);
            } else if (clearScope === 'all') {
                await window.api.clearAllPersistedMessages();
                setMessages({}); // Clear all messages in state
                setTimeout(() => doToast.t.success('clearedAllMessages'), 0);
            }
        } catch (error) {
            console.error("View: Error clearing messages:", error);
            setTimeout(() => doToast.t.error('failedToClearMessages', { error: error.message }), 0);
        } finally {
            setShowClearMessagesConfirmModal(false);
        }
    };

    // Filtered messages based on search term and format
    const filteredMessages = useCallback(() => {
        let currentMessages = [];
        if (selectedSubscription) {
            const key = `${selectedSubscription.profileName}_${selectedSubscription.topic}`;
            currentMessages = messages[key] || [];
        } else {
            // Aggregate all messages if no specific subscription is selected
            // This might cause performance issues if there are many topics with many messages.
            // Consider limiting this 'all messages' view or optimizing.
            Object.values(messages).forEach(topicMessages => {
                currentMessages = currentMessages.concat(topicMessages);
            });
        }

        // Sort messages by timestamp in ascending order
        currentMessages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        const finalFilteredMessages = currentMessages.filter(msg => {
            const topicText = msg.topic ? String(msg.topic) : '';
            const payloadText = msg.payload === undefined || msg.payload === null ? '' : String(msg.payload);
            const matchesSearch = messageSearchTerm === '' ||
                topicText.toLowerCase().includes(messageSearchTerm.toLowerCase()) ||
                payloadText.toLowerCase().includes(messageSearchTerm.toLowerCase());

            const matchesFormat = messageFilterFormat === 'All Messages' ||
                msg.format === messageFilterFormat;
            return matchesSearch && matchesFormat;
        });

        return finalFilteredMessages;
    }, [messages, selectedSubscription, messageSearchTerm, messageFilterFormat]);


    // Function to render payload content with syntax highlighting (no decoding here)
    const renderPayload = (payload, format) => {
        try {
            // Defensive: ensure payload is always a string to avoid Prism or string methods failing
            const rawPayload = payload === undefined || payload === null ? '' : payload;
            let content = rawPayload; // Payload is already expected to be a string from MQTT_Service
            let language = 'text';

            if (format === 'JSON') {
                // Ensure it's a valid JSON string before pretty-printing and highlighting
                try {
                    // Use the defensive rawPayload when parsing
                    content = JSON.stringify(JSON.parse(rawPayload), null, 2);
                    language = 'json';
                } catch (e) {
                    console.warn("Payload marked as JSON but invalid, rendering as plain text:", e);
                    // Fallback to plain text if JSON parsing fails
                    language = 'text';
                }
            } else if (format === 'XML') {
                // XML content is already a string from MQTT_Service
                language = Prism.languages.xml ? 'xml' : (Prism.languages.markup ? 'markup' : 'text');
            } else if (format === 'Base64') {
                // Payload is already a Base64 string from MQTT_Service. Just display it.
                // If you want to *display the decoded content* for Base64 in the UI,
                // you would need MQTT_Service to send *both* the raw Base64 string
                // AND its UTF-8 decoded equivalent (if possible).
                // For now, we display the Base64 string itself as code.
                language = 'text'; // Base64 itself is treated as plain text for highlighting
            } else if (format === 'Hex') {
                // Payload is already a Hex string from MQTT_Service. Just display it.
                language = 'text'; // Hex itself is treated as plain text for highlighting
            } else if (format === 'Markdown') {
                language = 'markdown';
            }

            const highlightedContent = Prism.highlight(String(content), Prism.languages[language] || Prism.languages.text, language);

            // Always use dangerouslySetInnerHTML for Prism-highlighted output
            return (
                <code className={`language-${language} line-numbers`} dangerouslySetInnerHTML={{ __html: highlightedContent }} />
            );
        } catch (e) {
            console.error("Error rendering payload:", e);
            return <code className="text-red-500">Error rendering payload: {e.message}<br/>Original: {payload}</code>;
        }
    };


    return (
        <div className="p-6 overflow-hidden h-screen flex flex-col bg-gray-100 dark:bg-dark-bg-primary text-gray-800 dark:text-dark-text-primary font-sans transition-colors duration-300">
            {/* Back button - Styled to match purple theme */}
            <button
                onClick={() => navigate("/")}
                className="px-4 py-2 mb-6 rounded-md bg-purple-600 dark:bg-dark-accent-purple text-white hover:bg-purple-700 dark:hover:bg-purple-600 shadow-md transition self-start flex items-center gap-2 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
            >
                <span className="text-lg">&larr;</span> {t('backToDashboard')}
            </button>

            <div className="flex-grow flex gap-6 overflow-hidden">
                {/* Subscriptions Panel */}
                <div className="w-1/3 min-w-[300px] bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-6 rounded-xl shadow-lg dark:shadow-dark-lg flex flex-col overflow-hidden border border-purple-200 dark:border-dark-border transition-colors duration-300">
                    <h2 className="text-2xl font-bold text-purple-700 dark:text-dark-accent-purple mb-4 border-b border-purple-300 dark:border-dark-border pb-3">{t('subscriptions')}</h2>
                    <button
                        onClick={handleAddSubscriptionClick}
                        className="bg-purple-600 dark:bg-dark-accent-purple text-white px-4 py-2 rounded-lg hover:bg-purple-700 dark:hover:bg-purple-600 shadow-md transition flex items-center justify-center gap-2 mb-4 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                    >
                        <Plus size={20} /> {t('addSubscription')}
                    </button>

                    <div className="flex-grow overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                        {savedSubscriptions.length === 0 ? ( // Iterate over savedSubscriptions
                            <p className="text-gray-500 dark:text-dark-text-muted text-center mt-4">No configured subscriptions. Add one to get started!</p>
                        ) : (
                            savedSubscriptions.map((sub, index) => { // Iterate over savedSubscriptions
                                const isCurrentlySubscribed = activeSubscriptions.some( // Check against activeSubscriptions
                                    (activeSub) => activeSub.profileName === sub.profileName && activeSub.topic === sub.topic
                                );
                                return (
                                    <div
                                        key={`${sub.profileName}-${sub.topic}-${index}`}
                                        className={`p-4 border rounded-lg shadow-sm cursor-pointer transition transform hover:scale-[1.01]
                                            ${selectedSubscription && selectedSubscription.profileName === sub.profileName && selectedSubscription.topic === sub.topic
                                                ? 'bg-purple-100 dark:bg-purple-900/30 border-purple-400 dark:border-purple-600 text-gray-900 dark:text-dark-text-primary' // Selected state
                                                : 'bg-gray-50 dark:bg-dark-bg-tertiary/50 border-gray-200 dark:border-dark-border text-gray-800 dark:text-dark-text-primary hover:bg-gray-100 dark:hover:bg-slate-700' // Default state
                                            }`}
                                        onClick={() => setSelectedSubscription(sub)}
                                    >
                                        <p className="font-semibold break-words text-purple-600 dark:text-dark-accent-purple">{sub.topic}</p>
                                        <p className="text-sm text-gray-600 dark:text-dark-text-secondary">Profile: {sub.profileName}</p>
                                        <p className="text-sm text-gray-600 dark:text-dark-text-secondary">QoS: {sub.qos}</p>
                                        <p className="text-xs text-gray-500 dark:text-dark-text-muted">Messages: {messages[`${sub.profileName}_${sub.topic}`]?.length || 0}</p>
                                        <div className="flex justify-end gap-2 mt-2">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleEditSubscriptionClick(sub); }}
                                                className="p-1 rounded-full text-purple-500 hover:bg-purple-100 transition focus:outline-none focus:ring-2 focus:ring-purple-500"
                                                title="Edit Subscription"
                                            >
                                                <Pencil size={16} />
                                            </button>
                                            {/* Toggle Subscribe/Unsubscribe Button */}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleToggleSubscribe(sub.profileName, sub.topic, sub.qos, sub.options);
                                                }}
                                                className={`px-3 py-1 rounded-full text-sm font-medium ${isCurrentlySubscribed ? 'bg-red-600 text-white' : 'bg-green-600 text-white'} hover:opacity-80 transition focus:outline-none focus:ring-2 ${isCurrentlySubscribed ? 'focus:ring-red-500' : 'focus:ring-green-500'}`}
                                                title={isCurrentlySubscribed ? "Unsubscribe from Broker" : "Subscribe to Broker"}
                                            >
                                                {isCurrentlySubscribed ? 'Unsubscribe' : 'Subscribe'}
                                            </button>
                                            {/* Dedicated Delete Configuration Button */}
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDeleteSubscriptionConfigurationClick(sub); }}
                                                className="p-1 rounded-full text-gray-500 hover:bg-gray-200 transition focus:outline-none focus:ring-2 focus:ring-gray-400"
                                                title="Delete Subscription Configuration (and unsubscribe if active)"
                                            >
                                                <Trash size={16} />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Messages Panel */}
                <div className="w-2/3 bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-6 rounded-xl shadow-lg dark:shadow-dark-lg flex flex-col overflow-hidden border border-purple-200 dark:border-dark-border transition-colors duration-300">
                    <h2 className="text-2xl font-bold text-purple-700 dark:text-dark-accent-purple mb-4 border-b border-purple-300 dark:border-dark-border pb-3">{t('messages')}
                        {selectedSubscription && (
                            <span className="text-lg text-gray-600 dark:text-dark-text-secondary ml-2">({selectedSubscription.topic})</span>
                        )}
                    </h2>

                    {/* Message Controls */}
                    <div className="flex flex-wrap gap-3 mb-4 items-center">
                        <input
                            type="text"
                            placeholder={t('searchMessages')}
                            value={messageSearchTerm}
                            onChange={(e) => setMessageSearchTerm(e.target.value)}
                            className="flex-grow p-2 border border-gray-300 dark:border-dark-border rounded bg-gray-100 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-muted focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple min-w-[150px]"
                        />
                        <select
                            value={messageFilterFormat}
                            onChange={(e) => setMessageFilterFormat(e.target.value)}
                            className="p-2 border border-gray-300 dark:border-dark-border rounded bg-gray-100 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        >
                            <option value="All Messages">{t('allFormats')}</option>
                            <option value="JSON">JSON</option>
                            <option value="Plain Text">Plain Text</option>
                            <option value="Base64">Base64</option>
                            <option value="Hex">Hex</option>
                            <option value="XML">XML</option>
                            <option value="Markdown">Markdown</option>
                        </select>
                        <label className="flex items-center gap-1 text-gray-700 dark:text-dark-text-secondary">
                            <input
                                type="checkbox"
                                checked={autoScroll}
                                onChange={(e) => setAutoScroll(e.target.checked)}
                                className="w-4 h-4 text-purple-600 dark:text-dark-accent-purple bg-gray-200 dark:bg-dark-bg-tertiary border-gray-300 dark:border-dark-border rounded focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                            />
                            {t('autoScroll')}
                        </label>
                        <button
                            onClick={handleDownloadMessages}
                            className="p-2 rounded-full text-purple-600 hover:bg-purple-100 transition focus:outline-none focus:ring-2 focus:ring-purple-500"
                            title="Download Messages"
                        >
                            <Download size={20} />
                        </button>
                        <button
                            onClick={() => handleClearMessages(selectedSubscription ? 'current' : 'all')}
                            className="p-2 rounded-full text-red-600 hover:bg-red-100 transition focus:outline-none focus:ring-2 focus:ring-red-500"
                            title={selectedSubscription ? `Clear Messages for ${selectedSubscription.topic}` : "Clear All Messages"}
                        >
                            <Trash size={20} />
                        </button>
                    </div>

                    {/* Message Display Area */}
                    <div className="flex-grow overflow-y-auto border border-purple-200 dark:border-dark-border rounded-lg p-4 bg-gray-50 dark:bg-dark-bg-tertiary/30 space-y-4 custom-scrollbar">
                        {filteredMessages().length === 0 ? (
                            <p className="text-gray-500 dark:text-dark-text-muted text-center mt-4">No messages yet to display. Subscribe to a topic and watch them appear!</p>
                        ) : (
                            filteredMessages().map((msg, index) => (
                                <div key={index} className="bg-white dark:bg-dark-bg-secondary p-3 rounded-lg shadow-md border border-gray-200 dark:border-dark-border">
                                    <div className="flex justify-between items-center text-sm text-gray-500 dark:text-dark-text-muted mb-1">
                                        <span className="font-medium text-purple-600 dark:text-dark-accent-purple">{msg.topic}</span>
                                        <span>QoS: {msg.qos} | Retain: {msg.retain ? 'Yes' : 'No'} | {formatTimestamp(msg.timestamp)}</span>
                                    </div>
                                    <div className="bg-gray-100 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary p-2 rounded text-sm overflow-x-auto whitespace-pre-wrap font-mono">
                                        {renderPayload(msg.payload, msg.format)}
                                    </div>
                                </div>
                            ))
                        )}
                        <div ref={messagesEndRef} /> {/* For auto-scrolling */}
                    </div>
                </div>
            </div>

            {/* Add/Edit Subscription Modal */}
            {showAddEditModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 dark:bg-opacity-70 flex justify-center items-center p-4 z-50">
                    <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md rounded-xl shadow-2xl dark:shadow-dark-xl p-6 w-full max-w-md border border-purple-200 dark:border-dark-border">
                        <h2 className="text-2xl font-bold text-purple-700 dark:text-dark-accent-purple mb-4">{isEditMode ? 'Edit Subscription' : 'Add New Subscription'}</h2>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">Connection Profile:</label>
                            <select
                                value={subProfileName}
                                onChange={(e) => setSubProfileName(e.target.value)}
                                className="w-full p-2 border border-gray-300 dark:border-dark-border rounded bg-gray-100 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                                // The disabled prop was removed here to allow selecting disconnected profiles
                            >
                                <option value="">Select a profile</option>
                                {connections.map((conn) => (
                                    <option key={conn.name} value={conn.name}>
                                        {conn.name} {connectedClients.has(conn.name) ? '(Connected)' : '(Disconnected)'}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">Topic *</label>
                            <input
                                type="text"
                                value={subTopic}
                                onChange={(e) => setSubTopic(e.target.value)}
                                placeholder="e.g., sensor/data"
                                className="w-full p-2 border border-gray-300 dark:border-dark-border rounded bg-gray-100 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary placeholder-gray-500 dark:placeholder-dark-text-muted focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                            />
                        </div>
                        <div className="mb-6">
                            <label className="block text-sm font-medium text-gray-700 dark:text-dark-text-secondary mb-1">QoS:</label>
                            <select
                                value={subQos}
                                onChange={(e) => setSubQos(e.target.value)}
                                className="w-full p-2 border border-gray-300 dark:border-dark-border rounded bg-gray-100 dark:bg-dark-bg-tertiary text-gray-800 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                            >
                                <option value="0">0</option>
                                <option value="1">1</option>
                                <option value="2">2</option>
                            </select>
                        </div>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowAddEditModal(false)}
                                className="px-4 py-2 text-gray-600 dark:text-dark-text-secondary hover:text-gray-800 dark:hover:text-dark-text-primary rounded-md transition focus:outline-none focus:ring-2 focus:ring-gray-400 dark:focus:ring-dark-border"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmitSubscription}
                                className="px-4 py-2 bg-purple-600 dark:bg-dark-accent-purple text-white rounded-md hover:bg-purple-700 dark:hover:bg-purple-600 transition focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                                disabled={isSubscribing}
                            >
                                {isSubscribing ? 'Processing...' : (isEditMode ? 'Update Subscription' : 'Add Subscription')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Clear Messages Confirmation Modal */}
            {showClearMessagesConfirmModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 dark:bg-opacity-70 flex justify-center items-center p-4 z-50">
                    <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md rounded-xl shadow-2xl dark:shadow-dark-xl p-6 w-full max-w-sm border border-purple-200 dark:border-dark-border">
                        <h2 className="text-2xl font-bold text-purple-700 dark:text-dark-accent-purple mb-4">Confirm Clear Messages</h2>
                        <p className="text-gray-800 dark:text-dark-text-primary mb-6">
                            Are you sure you want to clear {clearScope === 'current' && selectedSubscription
                                ? `messages for topic "<strong>${selectedSubscription.topic}</strong>" on profile "<strong>${selectedSubscription.profileName}</strong>"`
                                : "all messages"
                            }? This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowClearMessagesConfirmModal(false)}
                                className="px-4 py-2 text-gray-600 dark:text-dark-text-secondary hover:text-gray-800 dark:hover:text-dark-text-primary rounded-md transition focus:outline-none focus:ring-2 focus:ring-gray-400 dark:focus:ring-dark-border"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmClearMessages}
                                className="px-4 py-2 bg-red-600 dark:bg-dark-accent-red text-white rounded-md hover:bg-red-700 dark:hover:bg-red-600 transition focus:outline-none focus:ring-2 focus:ring-red-500 dark:focus:ring-dark-accent-red"
                            >
                                Clear
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Subscription Confirmation Modal */}
            {showDeleteConfirmModal && (
                <div className="fixed inset-0 bg-black bg-opacity-60 dark:bg-opacity-70 flex justify-center items-center p-4 z-50">
                    <div className="bg-white/95 dark:bg-dark-bg-secondary/95 backdrop-blur-md rounded-xl shadow-2xl dark:shadow-dark-xl p-6 w-full max-w-sm border border-purple-200 dark:border-dark-border">
                        <h2 className="text-2xl font-bold text-purple-700 dark:text-dark-accent-purple mb-4">Confirm Delete Subscription</h2>
                        <p className="text-gray-800 dark:text-dark-text-primary mb-6">
                            Are you sure you want to delete the subscription for topic "<strong>{subscriptionToDelete?.topic}</strong>" on profile "<strong>{subscriptionToDelete?.profileName}</strong>"?
                            This will also unsubscribe from the broker if currently active and clear all associated messages. This action cannot be undone.
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowDeleteConfirmModal(false)}
                                className="px-4 py-2 text-gray-600 dark:text-dark-text-secondary hover:text-gray-800 dark:hover:text-dark-text-primary rounded-md transition focus:outline-none focus:ring-2 focus:ring-gray-400 dark:focus:ring-dark-border"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmDeleteSubscription}
                                className="px-4 py-2 bg-red-600 dark:bg-dark-accent-red text-white rounded-md hover:bg-red-700 dark:hover:bg-red-600 transition focus:outline-none focus:ring-2 focus:ring-red-500 dark:focus:ring-dark-accent-red"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
export default Subscribe;

