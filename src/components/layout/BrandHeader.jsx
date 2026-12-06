import { Link } from "react-router-dom";
import { Dumbbell, Settings } from "lucide-react";

export default function BrandHeader({ rightSlot }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <Link to="/" className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center shadow-[0_0_16px_rgb(var(--accent-rgb)/0.28)]">
          <Dumbbell size={18} className="text-accent -rotate-45" strokeWidth={2.4} />
        </div>
        <span className="font-display text-[22px] font-bold italic tracking-tight">LIFT</span>
      </Link>

      <div className="flex items-center gap-2">
        {rightSlot}
        <Link
          to="/config"
          className="w-9 h-9 rounded-xl card-telemetry flex items-center justify-center hover:border-accent/40 transition-colors"
          aria-label="Configurações"
        >
          <Settings size={16} className="text-textSecondary" />
        </Link>
      </div>
    </div>
  );
}
