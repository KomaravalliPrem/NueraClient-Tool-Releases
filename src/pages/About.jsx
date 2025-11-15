import { GitBranch, Globe, Server, Cloud } from "lucide-react";
import BackButton from "../components/BackButton";

export default function About() {
  // Function to open external links in browser
  const openExternalLink = (url) => {
    if (window.api && window.api.openExternal) {
      window.api.openExternal(url);
    } else {
      // Fallback for web or if API not available
      window.open(url, '_blank');
    }
  };

  // Use a modern, centralized, clean container
  return (
    <div className="flex justify-center w-full min-h-screen bg-gray-50">
      <div className="p-8 max-w-4xl w-full text-gray-900">
        <BackButton to="/" label="Back to Home" />

        {/* ========================================================== */}
        {/* === SECTION 1: APP OVERVIEW (The "Hero" Section)       === */}
        {/* ========================================================== */}
        <div className="text-center pt-8 pb-10 border-b border-gray-200 mb-10">
          <div className="flex flex-col items-center">
            {/* Unique, simplified logo display */}
            <div className="w-20 h-20 bg-[#7c3aed] rounded-2xl flex items-center justify-center shadow-2xl mb-4">
              <span className="text-white text-3xl font-bold">MV</span> 
            </div>
            
            <h1 className="text-4xl font-extrabold text-gray-800 mb-2">MQTT View</h1>
            <p className="text-gray-600 text-xl mb-4">Your Modern MQTT Companion</p>
            
            <div className="flex items-center space-x-4">
                <span className="bg-green-100 text-green-700 font-semibold px-5 py-2 rounded-full text-md shadow-sm">
                    Version 1.0.1
                </span>
            </div>
          </div>
        </div>

        {/* ========================================================== */}
        {/* === SECTION 2: NUERAMQ PROMOTION (NEW FOCAL POINT)     === */}
        {/* ========================================================== */}
        <div className="bg-gradient-to-r from-[#7c3aed] to-purple-600 p-8 rounded-xl shadow-2xl mb-10 text-white">
            <div className="flex flex-col md:flex-row justify-between items-center">
                <div className="flex items-center mb-4 md:mb-0">
                    <Cloud className="w-8 h-8 mr-4 text-white" />
                    <div>
                        <h2 className="text-2xl font-bold">Get Your Dedicated MQTT Server Now!</h2>
                        <p className="text-purple-100 text-lg">Unlock the power of IoT with <b>NueraMQ Cloud</b> — fully managed and scalable.</p>
                    </div>
                </div>
                <button 
                   onClick={() => openExternalLink("https://main.d14m0psm74yhwh.amplifyapp.com/")}
                   className="flex items-center px-6 py-3 bg-white text-[#7c3aed] font-bold rounded-lg shadow-xl hover:bg-gray-100 transition duration-200 whitespace-nowrap cursor-pointer">
                    Learn More &rarr;
                </button>
            </div>
        </div>


        {/* ========================================================== */}
        {/* === SECTION 3: ABOUT / PITCH                           === */}
        {/* ========================================================== */}
        <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 mb-10">
          <h2 className="text-2xl font-bold text-gray-800 mb-3">About This Application</h2>
          <p className="text-gray-700 mb-4 leading-relaxed">
            MQTT View is a comprehensive, cross-platform MQTT client designed specifically for developers and IoT enthusiasts. Built with a modern <strong className="text-gray-900">Electron, React, and Tailwind CSS</strong> stack, it offers an intuitive, sleek interface for all your messaging needs.
          </p>
          <p className="text-gray-700 leading-relaxed">
            From testing <strong className="text-gray-900">IoT devices</strong> and <strong className="text-gray-900">analyzing real-time data flows</strong> to leveraging experimental <strong className="text-gray-900">AI-powered troubleshooting</strong>, MQTT View is the indispensable tool for effectively managing and debugging your MQTT traffic.
          </p>
        </div>

        {/* ========================================================== */}
        {/* === SECTION 4: KEY FEATURES / TECH STACK               === */}
        {/* ========================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
            {/* Key Features Block */}
            <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                    <Server className="w-5 h-5 mr-2 text-red-500" /> Key Features
                </h2>
                <ul className="space-y-3 text-sm text-gray-700">
                    <li className="flex items-center">✅ Real-time Topic Subscriptions & Publishing (QoS)</li>
                    <li className="flex items-center">✅ Advanced Data Analytics & Scripting</li>
                    <li className="flex items-center">✅ Serial/COM Port Bridging for IoT Devices</li>
                    <li className="flex items-center">✅ Persistent Connection & Security (TLS/SSL)</li>
                    <li className="flex items-center">✅ Experimental AI Troubleshooting Companion</li>
                </ul>
            </div>

            {/* Tech Stack Block */}
            <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                    <GitBranch className="w-5 h-5 mr-2 text-blue-500" /> Built With
                </h2>
                <ul className="space-y-3 text-sm text-gray-700">
                    <li><strong className="text-gray-900">Electron</strong>: Cross-platform desktop framework</li>
                    <li><strong className="text-gray-900">React/Vite</strong>: Component-based UI and fast tooling</li>
                    <li><strong className="text-gray-900">Tailwind CSS</strong>: Modern, responsive styling</li>
                    <li><strong className="text-gray-900">MQTT.js</strong>: Reliable MQTT protocol handling</li>
                </ul>
            </div>
        </div>

        {/* ========================================================== */}
        {/* === SECTION 5: CALL TO ACTION / LINKS                  === */}
        {/* ========================================================== */}
        <div className="flex justify-center space-x-6 pb-10">
            {/* GitHub Link */}
            <button 
               onClick={() => openExternalLink("https://github.com")}
               className="flex items-center px-6 py-3 bg-gray-800 text-white rounded-lg shadow-lg hover:bg-gray-700 transition duration-200 cursor-pointer">
                <GitBranch className="w-5 h-5 mr-2" /> GitHub
            </button>
            
            {/* Website Link */}
            <button 
               onClick={() => openExternalLink("https://www.nueramq.com")}
               className="flex items-center px-6 py-3 bg-[#7c3aed] text-white rounded-lg shadow-lg hover:bg-purple-700 transition duration-200 cursor-pointer">
                <Globe className="w-5 h-5 mr-2" /> Website
            </button>
        </div>
        
        {/* ========================================================== */}
        {/* === SECTION 6: FOOTER (Copyright)                      === */}
        {/* ========================================================== */}
        <div className="text-center text-sm text-gray-500 pt-5 border-t border-gray-200">
            <p>&copy; {new Date().getFullYear()} MQTT View. All rights reserved.</p>
        </div>

      </div>
    </div>
  );
}
