import { Link } from "react-router-dom";
import { User, Settings } from "lucide-react";

export default function Topbar() {
  return (
    <header className="w-full px-6 py-3 bg-gradient-to-r from-purple-600/80 to-indigo-700/80 dark:from-slate-800/80 dark:to-slate-900/80 backdrop-blur-md text-white shadow-lg dark:shadow-dark-lg flex justify-between items-center sticky top-0 z-40 border-l border-white/20 dark:border-gray-700/30 transition-all duration-300 overflow-visible">
      <div className="text-xl font-bold tracking-wide flex items-center gap-2">
        <span className="bg-gradient-to-r from-white to-purple-200 bg-clip-text text-transparent">MQTT View</span>
        <span className="text-sm text-purple-200 dark:text-purple-300">| Your MQTT Companion</span>
      </div>
      <div className="flex gap-4 items-center">
        <Link
          to="/settings"
          className="p-2 rounded-lg hover:bg-white/20 dark:hover:bg-slate-700/60 transition-all duration-300 backdrop-blur-sm hover:shadow-md"
          title="Settings"
        >
          <Settings size={20} />
        </Link>
        <Link
          to="/profile"
          className="p-2 rounded-lg hover:bg-white/20 dark:hover:bg-slate-700/60 transition-all duration-300 backdrop-blur-sm hover:shadow-md"
          title="Profile"
        >
          <User size={20} />
        </Link>
      </div>
    </header>
  );
}
