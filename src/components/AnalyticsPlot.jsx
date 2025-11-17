// AnalyticsPlot.jsx (New File)
import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LineChart, Line, ResponsiveContainer, Legend } from "recharts";
import { FiTrash, FiBarChart, FiActivity } from "react-icons/fi";
import { useLanguage } from "../contexts/LanguageContext";

// Helper to format timestamp for XAxis (can be imported or defined here)
const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit' });
};
const formatTimestamp2 = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' , second: '2-digit'});
};

// Use React.memo to prevent re-renders unless the 'plot' object itself changes.
const AnalyticsPlot = React.memo(({
    plot,
    availableProfiles,
    availableScripts,
    allSubscriptions,
    handlePlotConfigChange,
    handleDeletePlot,
    handlePlotNameChange,
}) => {
    const { t } = useLanguage();

    // Helper to get topics for a given profile (moved here)
    const getTopicsForProfile = (profileName) => {
        return allSubscriptions
            .filter(sub => sub.profileName === profileName)
            .map(sub => sub.topic);
    };

    // Helper to get scripts for a given profile and topic (moved here)
    const getScriptsForProfileAndTopic = (profileName, topic) => {
        return availableScripts
            .filter(script => script.profileName === profileName && script.topic === topic)
            .map(script => script.name);
    };

    // This data structure helps recharts access nested data points (d.data.key)
    const dataKeyAccessor = (key) => (d) => d.data && d.data[key];

    return (
        <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-4 rounded-xl border border-purple-200 dark:border-dark-border shadow-lg dark:shadow-dark-lg transition-colors duration-300">
            <div className="flex justify-between items-center mb-4 border-b border-gray-200 dark:border-dark-border pb-2">
                {/* Editable Input Field for Plot Name */}
                <input
                    type="text"
                    value={plot.name}
                    onChange={(e) => handlePlotNameChange(plot.id, e.target.value)}
                    className="text-xl font-semibold text-purple-700 dark:text-dark-accent-purple border-none bg-transparent dark:bg-transparent focus:ring-0 focus:outline-none w-3/4 p-0 m-0"
                    placeholder={plot.topic || plot.scriptName ? `${plot.topic} / ${plot.scriptName}` : t('newPlot')}
                    title="Edit Plot Name"
                />
                
                {/* Action Buttons (Chart Type Switch, Delete) */}
                <div className="flex gap-2">
                    {/* Plot Type Selector */}
                    <button
                        onClick={() => handlePlotConfigChange(plot.id, 'type', plot.type === 'line' ? 'bar' : 'line')}
                        className="p-1 rounded-md text-gray-600 dark:text-dark-text-secondary hover:bg-gray-200 dark:hover:bg-slate-700 transition"
                        title={plot.type === 'line' ? 'Switch to Bar Chart' : 'Switch to Line Chart'}
                    >
                        {plot.type === 'line' ? <FiBarChart size={20} /> : <FiActivity size={20} />}
                    </button>
                    {/* Delete Plot Button */}
                    <button
                        onClick={() => handleDeletePlot(plot.id)}
                        className="p-1 rounded-md text-red-600 dark:text-dark-accent-red hover:bg-red-100 dark:hover:bg-red-900/20 transition"
                        title="Delete Plot"
                    >
                        <FiTrash size={20} />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                {/* Profile Selector */}
                <div>
                    <label htmlFor={`profile-${plot.id}`} className="block text-xs font-medium text-gray-600 dark:text-dark-text-secondary mb-1">Profile:</label>
                    <select
                        id={`profile-${plot.id}`}
                        value={plot.profileName}
                        onChange={(e) => handlePlotConfigChange(plot.id, 'profileName', e.target.value)}
                        className="w-full p-2 text-sm border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                    >
                        <option value="">{t('selectProfile')}</option>
                        {availableProfiles.map(profile => (
                            <option key={profile} value={profile}>{profile}</option>
                        ))}
                    </select>
                </div>
                {/* Topic Selector */}
                <div>
                    <label htmlFor={`topic-${plot.id}`} className="block text-xs font-medium text-gray-600 dark:text-dark-text-secondary mb-1">Topic:</label>
                    <select
                        id={`topic-${plot.id}`}
                        value={plot.topic}
                        onChange={(e) => handlePlotConfigChange(plot.id, 'topic', e.target.value)}
                        className="w-full p-2 text-sm border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        disabled={!plot.profileName || getTopicsForProfile(plot.profileName).length === 0}
                    >
                        <option value="">{t('selectTopic')}</option>
                        {getTopicsForProfile(plot.profileName).map(topic => (
                            <option key={topic} value={topic}>{topic}</option>
                        ))}
                    </select>
                </div>
                {/* Script Selector */}
                <div>
                    <label htmlFor={`script-${plot.id}`} className="block text-xs font-medium text-gray-600 dark:text-dark-text-secondary mb-1">Script:</label>
                    <select
                        id={`script-${plot.id}`}
                        value={plot.scriptName}
                        onChange={(e) => handlePlotConfigChange(plot.id, 'scriptName', e.target.value)}
                        className="w-full p-2 text-sm border border-gray-300 dark:border-dark-border rounded-md bg-white dark:bg-dark-bg-tertiary text-gray-900 dark:text-dark-text-primary focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-dark-accent-purple"
                        disabled={!plot.profileName || !plot.topic || getScriptsForProfileAndTopic(plot.profileName, plot.topic).length === 0}
                    >
                        <option value="">{t('selectScript')}</option>
                        {getScriptsForProfileAndTopic(plot.profileName, plot.topic).map(scriptName => (
                            <option key={scriptName} value={scriptName}>{scriptName}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Render Chart based on plot.type */}
            {plot.data && plot.data.length > 0 && plot.dataKeys && plot.dataKeys.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                    {plot.type === 'line' ? (
                        <LineChart data={plot.data}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis
                                dataKey="timestamp"
                                tickFormatter={formatTimestamp}
                                angle={0}
                                textAnchor="middle"
                                height={50}
                                interval="equidistant"
                            />
                            <YAxis />
                            <Tooltip labelFormatter={formatTimestamp2} />
                            <Legend />
                            {plot.dataKeys.map((key, index) => (
                                <Line
                                    key={key}
                                    type="monotone"
                                    dataKey={dataKeyAccessor(key)} // Use the accessor
                                    stroke={['#8884d8', '#82ca9d', '#ffc658', '#ff7300'][index % 4]}
                                    strokeWidth={2}
                                    name={key}
                                />
                            ))}
                        </LineChart>
                    ) : ( // Bar Chart
                        <BarChart data={plot.data}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis
                                dataKey="timestamp"
                                tickFormatter={formatTimestamp}
                                angle={0}
                                textAnchor="middle"
                                height={50}
                                interval="equidistant"
                            />
                            <YAxis />
                            <Tooltip labelFormatter={formatTimestamp2} />
                            <Legend />
                            {plot.dataKeys.map((key, index) => (
                                <Bar
                                    key={key}
                                    dataKey={dataKeyAccessor(key)} // Use the accessor
                                    fill={['#8884d8', '#82ca9d', '#ffc658', '#ff7300'][index % 4]}
                                    name={key}
                                />
                            ))}
                        </BarChart>
                    )}
                </ResponsiveContainer>
            ) : (
                <div className="h-[300px] flex items-center justify-center text-gray-500 dark:text-dark-text-muted italic">
                    {plot.profileName && plot.topic ?
                        "No data found for this plot configuration. Ensure MQTT messages are being received and processed correctly." :
                        t('selectProfileTopicMessage')
                    }
                </div>
            )}
        </div>
    );
});

export default AnalyticsPlot;