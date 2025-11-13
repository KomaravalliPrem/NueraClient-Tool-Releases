import { Link } from "react-router-dom";
import { User, Settings } from "lucide-react";

export default function Topbar() {
  return (
    <header className="w-full px-6 py-3 bg-gradient-to-r from-slack-topbar to-purple-700 text-white shadow flex justify-between items-center sticky top-0 z-40 border-l border-slate-700">
      <div className="text-xl font-bold tracking-wide flex items-center gap-2">
        <span className="text-white">MQTT View</span>
        <span className="text-sm text-slack-accent">| Your MQTT Companion</span>
      </div>
      <div className="flex gap-4 items-center">
        <Link
          to="/settings"
          className="hover:text-slack-accent transition"
          title="Settings"
        >
          <Settings size={20} />
        </Link>
        <Link
          to="/profile"
          className="hover:text-slack-accent transition"
          title="Profile"
        >
          <User size={20} />
        </Link>
      </div>
    </header>
  );
}
