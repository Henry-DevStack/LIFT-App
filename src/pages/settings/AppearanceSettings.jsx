import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Palette, Sparkles } from "lucide-react";
import { db } from "../../services/storage";
import { ACCENT_PRESETS, SURFACE_THEMES, setAccent, setSurfaceTheme } from "../../services/theme";
import SettingsLayout from "../../components/layout/SettingsLayout";

export default function AppearanceSettings() {
  const [theme, setTheme] = useState(() => ({
    surfaceId: "obsidian",
    ...db.getTheme(),
  }));

  function handlePickColor(hex) {
    setTheme(setAccent(hex));
  }

  function handlePickSurface(surfaceId) {
    setTheme(setSurfaceTheme(surfaceId));
  }

  return (
    <SettingsLayout
      title="Aparência"
      description="Personalize a atmosfera do LIFT e a cor de destaque usada em botões, gráficos e anéis."
    >
      {/* Atmosfera / Tema de superfícies */}
      <div className="card-telemetry rounded-xl2 p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={16} className="text-accent" />
          <span className="text-xs font-medium text-textSecondary uppercase tracking-wide">
            Atmosfera
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {SURFACE_THEMES.map((preset) => {
            const active = (theme.surfaceId || "obsidian") === preset.id;
            return (
              <motion.button
                key={preset.id}
                whileTap={{ scale: 0.97 }}
                onClick={() => handlePickSurface(preset.id)}
                className={`p-3 rounded-xl2 border text-left transition-colors ${
                  active ? "border-accent bg-accent/10" : "border-border bg-surface2/60"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-full border border-white/15"
                      style={{ backgroundColor: preset.preview[0] }}
                    />
                    <span
                      className="w-4 h-4 rounded-full border border-white/15 -ml-2.5"
                      style={{ backgroundColor: preset.preview[1] }}
                    />
                  </div>
                  {active && <Check size={14} className="text-accent" />}
                </div>
                <p className="text-xs font-semibold text-textPrimary">{preset.name}</p>
                <p className="text-[10px] text-textSecondary leading-snug mt-0.5">{preset.description}</p>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Cor de destaque */}
      <div className="card-telemetry rounded-xl2 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Palette size={16} className="text-accent" />
          <span className="text-xs font-medium text-textSecondary uppercase tracking-wide">
            Cor do app
          </span>
        </div>
        <div className="flex flex-wrap gap-3 mb-3">
          {ACCENT_PRESETS.map((preset) => (
            <motion.button
              key={preset.hex}
              whileTap={{ scale: 0.9 }}
              onClick={() => handlePickColor(preset.hex)}
              className="w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors"
              style={{
                backgroundColor: preset.hex,
                borderColor: theme.accent === preset.hex ? "#fff" : "transparent",
              }}
              aria-label={preset.name}
            >
              {theme.accent === preset.hex && <Check size={16} className="text-black/70" />}
            </motion.button>
          ))}
          <label className="w-9 h-9 rounded-full border border-dashed border-border flex items-center justify-center text-textSecondary text-[9px] cursor-pointer overflow-hidden relative">
            +
            <input
              type="color"
              value={theme.accent}
              onChange={(e) => handlePickColor(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        </div>
        <p className="text-textSecondary/60 text-[11px] leading-relaxed">
          Escolha a cor de destaque usada nos botões, gráficos e ícones ativos do app.
        </p>
      </div>
    </SettingsLayout>
  );
}
