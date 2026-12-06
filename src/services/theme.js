import { db } from "./storage";

// Presets de cor pra facilitar a escolha (além do seletor livre).
export const ACCENT_PRESETS = [
  { name: "Violeta", hex: "#8b5cf6" },
  { name: "Limão", hex: "#c8f751" },
  { name: "Ciano", hex: "#4fd6e8" },
  { name: "Laranja", hex: "#ff9b52" },
  { name: "Rosa", hex: "#ff6fa5" },
  { name: "Azul", hex: "#5b9dff" },
  { name: "Vermelho", hex: "#ff6f6f" },
  { name: "Amarelo", hex: "#ffcf5c" },
  { name: "Verde", hex: "#5cd68a" },
  { name: "Menta", hex: "#5ce8c5" },
];

// Presets de atmosfera (fundo, cartões, bordas e contraste de texto).
export const SURFACE_THEMES = [
  {
    id: "obsidian",
    name: "Obsidian",
    description: "Preto profundo com contraste violeta",
    preview: ["#08080c", "#12121a"],
    vars: {
      "--bg-rgb": "8 8 12",
      "--surface-rgb": "18 18 26",
      "--surface2-rgb": "26 26 38",
      "--border-rgb": "38 38 54",
      "--text-primary-rgb": "245 245 250",
      "--text-secondary-rgb": "148 148 168",
      "--glass-bg": "rgba(14, 14, 20, 0.88)",
      "--card-highlight": "rgba(255, 255, 255, 0.05)",
    },
  },
  {
    id: "carbon",
    name: "Carbon OLED",
    description: "Preto profundo para economia em AMOLED",
    preview: ["#030304", "#0e0f12"],
    vars: {
      "--bg-rgb": "3 3 4",
      "--surface-rgb": "14 15 18",
      "--surface2-rgb": "22 24 29",
      "--border-rgb": "36 39 46",
      "--text-primary-rgb": "245 247 250",
      "--text-secondary-rgb": "142 148 160",
      "--glass-bg": "rgba(14, 15, 18, 0.84)",
      "--card-highlight": "rgba(255, 255, 255, 0.04)",
    },
  },
  {
    id: "midnight",
    name: "Midnight",
    description: "Azul-ardósia noturno",
    preview: ["#0a0e17", "#131a29"],
    vars: {
      "--bg-rgb": "10 14 23",
      "--surface-rgb": "19 26 41",
      "--surface2-rgb": "28 38 58",
      "--border-rgb": "45 58 84",
      "--text-primary-rgb": "241 245 251",
      "--text-secondary-rgb": "148 163 184",
      "--glass-bg": "rgba(19, 26, 41, 0.82)",
      "--card-highlight": "rgba(255, 255, 255, 0.06)",
    },
  },
  {
    id: "daylight",
    name: "Daylight",
    description: "Modo claro editorial",
    preview: ["#f3f4f6", "#ffffff"],
    vars: {
      "--bg-rgb": "243 244 246",
      "--surface-rgb": "255 255 255",
      "--surface2-rgb": "232 235 240",
      "--border-rgb": "214 219 226",
      "--text-primary-rgb": "17 20 24",
      "--text-secondary-rgb": "96 104 118",
      "--glass-bg": "rgba(255, 255, 255, 0.82)",
      "--card-highlight": "rgba(255, 255, 255, 0.8)",
    },
  },
];

function hexToRgbTriplet(hex) {
  const n = hex.replace("#", "");
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

// Escurece um hex em uma porcentagem (0-1), pra gerar a variante "dim"
// usada em hovers/estados ativos sem o usuário precisar escolher duas cores.
function darken(hex, amount = 0.18) {
  const n = hex.replace("#", "");
  const r = Math.round(parseInt(n.slice(0, 2), 16) * (1 - amount));
  const g = Math.round(parseInt(n.slice(2, 4), 16) * (1 - amount));
  const b = Math.round(parseInt(n.slice(4, 6), 16) * (1 - amount));
  return `#${[r, g, b].map((v) => Math.max(0, v).toString(16).padStart(2, "0")).join("")}`;
}

export function applyTheme(accentHex, surfaceId = "obsidian") {
  const accentDim = darken(accentHex);
  const root = document.documentElement;
  root.style.setProperty("--accent", accentHex);
  root.style.setProperty("--accent-dim", accentDim);
  root.style.setProperty("--accent-rgb", hexToRgbTriplet(accentHex));
  root.style.setProperty("--accent-dim-rgb", hexToRgbTriplet(accentDim));

  const surface = SURFACE_THEMES.find((t) => t.id === surfaceId) || SURFACE_THEMES[0];
  Object.entries(surface.vars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });

  return { accent: accentHex, accentDim, surfaceId: surface.id };
}

export function initTheme() {
  const theme = db.getTheme();
  return applyTheme(theme.accent || "#8b5cf6", theme.surfaceId || "obsidian");
}

export function setAccent(accentHex) {
  const current = db.getTheme();
  const theme = applyTheme(accentHex, current.surfaceId || "obsidian");
  db.saveTheme(theme);
  return theme;
}

export function setSurfaceTheme(surfaceId) {
  const current = db.getTheme();
  const theme = applyTheme(current.accent || "#8b5cf6", surfaceId);
  db.saveTheme(theme);
  return theme;
}

export function getAccentColor() {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  return value || "#8b5cf6";
}
