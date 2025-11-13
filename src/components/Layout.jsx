import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function Layout({ children }) {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="ml-60 flex-1 overflow-y-auto bg-slack-background">
        <Topbar />
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
