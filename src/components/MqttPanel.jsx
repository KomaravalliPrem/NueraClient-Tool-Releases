import React from 'react';

const ConnectionCard = ({ title, host, port, protocol, status }) => {
  const statusColors = {
    Connected: 'text-green-600',
    Disconnected: 'text-gray-500',
    Connecting: 'text-yellow-500',
  };

  return (
    <div className="bg-white rounded-xl shadow p-4 mb-4 border border-gray-200">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">{title}</h3>
        <span className={`text-sm ${statusColors[status]}`}>{status}</span>
      </div>
      <p className="text-sm">Host: {host}</p>
      <p className="text-sm">Port: {port}</p>
      <p className="text-sm mb-2">Protocol: {protocol}</p>
      <div className="flex gap-2">
        {status !== 'Connected' && <button className="bg-green-500 text-white px-3 py-1 rounded">Connect</button>}
        <button className="bg-purple-200 text-black px-3 py-1 rounded">Edit</button>
        {status === 'Connected' && <button className="bg-red-500 text-white px-3 py-1 rounded">Disconnect</button>}
      </div>
    </div>
  );
};

export default ConnectionCard;
