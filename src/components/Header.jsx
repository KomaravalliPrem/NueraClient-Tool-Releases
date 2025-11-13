import React from 'react';

const Header = ({ title }) => (
  <div className="mb-6">
    <h2 className="text-2xl font-bold text-gray-800">{title}</h2>
    <p className="text-sm text-gray-500">Manage your MQTT connections and monitor real-time data flows</p>
  </div>
);

export default Header;
