import { Link } from "react-router-dom";
import { User, Settings } from "lucide-react";

export default function Topbar() {
  return (
    <header className="w-full px-6 py-3 bg-gradient-to-r from-slack-topbar to-purple-700 dark:from-slate-800 dark:to-slate-900 text-white shadow dark:shadow-dark-md flex justify-between items-center sticky top-0 z-40 border-l border-slate-700 dark:border-dark-border transition-colors duration-300">
      <div className="text-xl font-bold tracking-wide flex items-center gap-2">
        <span className="text-white">MQTT View</span>
        <span className="text-sm text-slack-accent dark:text-dark-accent-purple">| Your MQTT Companion</span>
      </div>
      <div className="flex gap-4 items-center">
        <Link
          to="/settings"
          className="hover:text-slack-accent dark:hover:text-dark-accent-purple transition"
          title="Settings"
        >
          <Settings size={20} />
        </Link>
        <Link
          to="/profile"
          className="hover:text-slack-accent dark:hover:text-dark-accent-purple transition"
          title="Profile"
        >
          <User size={20} />
        </Link>
      </div>
    </header>
  );
}
