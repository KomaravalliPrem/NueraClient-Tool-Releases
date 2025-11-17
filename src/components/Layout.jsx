import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function Layout({ children }) {
  return (
    <div className="flex h-screen overflow-hidden bg-slack-background dark:bg-dark-bg-primary transition-colors duration-300">
      <Sidebar />
      <div className="ml-60 flex-1 overflow-y-auto bg-slack-background dark:bg-dark-bg-primary transition-colors duration-300">
        <Topbar />
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
