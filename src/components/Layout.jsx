import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function Layout({ children }) {
  return (
    <div className="flex h-screen overflow-hidden bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-dark-bg-primary dark:via-slate-900 dark:to-slate-800 transition-all duration-300">
      <Sidebar />
      <div className="ml-60 flex-1 overflow-y-auto bg-gradient-to-br from-gray-50/80 via-blue-50/80 to-indigo-100/80 dark:from-dark-bg-primary/80 dark:via-slate-900/80 dark:to-slate-800/80 backdrop-blur-sm transition-all duration-300">
        <Topbar />
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
