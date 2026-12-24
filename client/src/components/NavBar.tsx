import { ArrowLeft, ChartNoAxesColumn, Settings, Timer } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import AccountMenu from "./AccountMenu";

interface NavBarProps {
  currentView: "timer" | "reports";
  onSettingsClick: () => void;
  onViewChange: (view: "timer" | "reports") => void;
}

export default function NavBar({ currentView, onSettingsClick, onViewChange }: NavBarProps) {
  const { session } = useAuth();
  const reports = currentView === "reports";
  const ViewIcon = reports ? ArrowLeft : ChartNoAxesColumn;

  return (
    <nav className="topbar">
      <h1>
        <button className="brand" onClick={() => onViewChange("timer")}>
          <Timer size={28} strokeWidth={2.1} />
          Pomofocus
        </button>
      </h1>
      <div className="flex items-center gap-2.5">
        <button className="glass-pill px-4" onClick={() => onViewChange(reports ? "timer" : "reports")}>
          <ViewIcon size={19} strokeWidth={2.2} />
          {reports ? "Timer" : "Reports"}
        </button>
        <button className="glass-pill" onClick={onSettingsClick}
          title="Settings" aria-label="Settings" aria-haspopup="dialog">
          <Settings size={20} />
        </button>
        {session && <AccountMenu />}
      </div>
    </nav>
  );
}
