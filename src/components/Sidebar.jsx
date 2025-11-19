import { Link, useLocation } from "react-router-dom";
import {
  Network,
  Eye,
  Send,
  BarChart2,
  Code,
  FileText,
  Sparkles,
  Info,
  CloudCog,
  Puzzle
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

export default function Sidebar() {
  const { pathname } = useLocation();
  const { t } = useLanguage();

  const navItems = [
    { path: "/connections", icon: <Network size={20} />, label: t('connections') },
    { path: "/publish", icon: <Send size={20} />, label: t('publish') },
    { path: "/serial-port", icon: <CloudCog size={20} />, label: t('serialPort') },
    { path: "/subscribe", icon: <Eye size={20} />, label: t('subscribe') },
    { path: "/analytics", icon: <BarChart2 size={20} />, label: t('analytics') },
    { path: "/script", icon: <Code size={20} />, label: t('script') },
    { path: "/log", icon: <FileText size={20} />, label: t('log') },
    { path: "/ai-suggestions", icon: <Sparkles size={20} />, label: t('aiSuggestions') },
    { path: "/plugins", icon: <Puzzle size={20} />, label: t('plugins') },
  ];

  return (
    <div className="w-60 min-h-screen fixed top-0 left-0 bg-gradient-to-b from-[#4A154B] to-[#2E0A30] dark:from-slate-900 dark:to-slate-950 text-white flex flex-col justify-between transition-colors duration-300">
      <div>
        <div className="p-4 border-b border-slack-hover dark:border-dark-border">
          <h1 className="text-lg font-bold">MQTT View</h1>
          <p className="text-xs text-slack-accent dark:text-dark-accent-purple">MQTT Desktop Client</p>
        </div>
        <nav className="flex flex-col p-4 gap-2">
          {navItems.map(({ path, icon, label }) => {
            const isActive = pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-3 px-3 py-2 rounded transition-all duration-150 ease-in-out ${
                  isActive
                    ? "bg-purple-800/40 dark:bg-purple-900/60 border-l-4 border-yellow-400 dark:border-purple-400"
                    : "hover:bg-slack-hover dark:hover:bg-slate-800"
                }`}
              >
                {icon}
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-white/20 dark:border-gray-700/30 backdrop-blur-sm">
        <Link
          to="/about"
          className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-300 ease-in-out backdrop-blur-sm ${
            pathname === "/about"
              ? "bg-white/20 dark:bg-purple-900/60 border-l-4 border-yellow-400 dark:border-purple-400 shadow-lg"
              : "hover:bg-white/10 dark:hover:bg-slate-800/60 hover:shadow-md"
          }`}
        >
          <Info size={20} />
          <span>{t('about')}</span>
        </Link>
      </div>
    </div>
  );
}
