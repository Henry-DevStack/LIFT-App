import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Trash2, X, Flame, Utensils, Coffee, Sun, Apple, Moon, Sparkles } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { db } from "../services/storage";
import { getAccentColor } from "../services/theme";
import BrandHeader from "../components/layout/BrandHeader";

const MEAL_TYPES = [
  { key: "cafe", label: "Café da manhã", icon: Coffee },
  { key: "almoco", label: "Almoço", icon: Sun },
  { key: "lanche", label: "Lanche", icon: Apple },
  { key: "jantar", label: "Jantar", icon: Moon },
  { key: "extra", label: "Extra", icon: Sparkles },
];

function emptyForm() {
  return { type: "cafe", name: "", calories: "", protein: "", carbs: "", fat: "" };
}

export default function NutritionPage() {
  const [meals, setMeals] = useState([]);
  const [profile] = useState(() => db.getProfile());
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm());

  useEffect(() => {
    setMeals(db.getMeals());
  }, []);

  const todayMeals = meals.filter(
    (m) => new Date(m.date).toDateString() === new Date().toDateString()
  );

  const totals = todayMeals.reduce(
    (acc, m) => ({
      calories: acc.calories + (Number(m.calories) || 0),
      protein: acc.protein + (Number(m.protein) || 0),
      carbs: acc.carbs + (Number(m.carbs) || 0),
      fat: acc.fat + (Number(m.fat) || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const goal = Number(profile.dailyCalorieGoal) || 2200;
  const proteinGoal = Number(profile.proteinGoal) || 150;
  const carbGoal = Number(profile.carbGoal) || 220;
  const fatGoal = Number(profile.fatGoal) || 70;

  const pct = Math.min(100, Math.round((totals.calories / goal) * 100));
  const remaining = Math.max(0, goal - totals.calories);
  const accentColor = getAccentColor();

  const macroSum = totals.protein + totals.carbs + totals.fat;
  const donutData =
    macroSum > 0
      ? [
          { name: "Proteínas", value: totals.protein, color: accentColor },
          { name: "Carboidratos", value: totals.carbs, color: "#6366f1" },
          { name: "Gorduras", value: totals.fat, color: "#4fd6e8" },
        ]
      : [{ name: "Vazio", value: 1, color: "rgb(var(--surface2-rgb))" }];

  function handleAdd() {
    if (!form.name.trim() || !form.calories) return;
    setMeals(db.addMeal(form));
    setForm(emptyForm());
    setShowForm(false);
  }

  function handleDelete(id) {
    setMeals(db.deleteMeal(id));
  }

  return (
    <div className="relative px-5 pt-5 pb-6">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 h-52 -z-10 max-w-[480px] mx-auto"
        style={{
          background:
            "radial-gradient(85% 90% at 22% 0%, rgb(var(--accent-rgb) / 0.16) 0%, transparent 72%)",
        }}
      />

      <BrandHeader />

      <div className="mb-5">
        <h1 className="font-display text-[26px] font-bold tracking-tight leading-tight">Sua dieta</h1>
        <p className="text-textSecondary text-sm mt-1">Cuide do seu corpo dentro e fora da academia.</p>
      </div>

      {/* Calorias do dia */}
      <div
        className="card-telemetry rounded-2xl p-4 mb-4 border-accent/20"
        style={{
          background:
            "linear-gradient(120deg, rgb(var(--surface-rgb)) 45%, rgb(var(--accent-rgb) / 0.14) 100%)",
        }}
      >
        <div className="flex items-center gap-1.5 text-xs font-medium text-textSecondary mb-2">
          <Flame size={15} className="text-accent fill-accent" />
          <span>Calorias do dia</span>
        </div>

        <p className="num text-3xl font-bold leading-none mb-3">
          {totals.calories.toLocaleString("pt-BR")}
          <span className="text-textSecondary text-base font-medium">
            {" "}
            / {goal.toLocaleString("pt-BR")} kcal
          </span>
        </p>

        <div className="h-2 bg-surface2 rounded-full overflow-hidden mb-2">
          <motion.div
            className="h-full bg-accent rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          />
        </div>

        <p className="num text-[11px] text-textSecondary text-right">
          {remaining.toLocaleString("pt-BR")} kcal restantes
        </p>
      </div>

      {/* Card de Macros com gráfico donut */}
      <div className="card-telemetry rounded-2xl p-4 mb-5">
        <div className="flex items-center gap-2 text-xs font-medium text-textSecondary mb-3">
          <Utensils size={14} className="text-accent" />
          <span>Macros</span>
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div className="w-24 h-24 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  innerRadius={28}
                  outerRadius={42}
                  stroke="none"
                  paddingAngle={macroSum > 0 ? 3 : 0}
                >
                  {donutData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="flex-1 space-y-2.5">
            <MacroRow label="Proteínas" value={totals.protein} target={proteinGoal} color={accentColor} />
            <MacroRow label="Carboidratos" value={totals.carbs} target={carbGoal} color="#6366f1" />
            <MacroRow label="Gorduras" value={totals.fat} target={fatGoal} color="#4fd6e8" />
          </div>
        </div>

        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowForm(true)}
          className="w-full py-3 rounded-xl bg-surface2/90 hover:bg-surface2 border border-border text-sm font-semibold text-textPrimary flex items-center justify-center gap-2 transition-colors"
        >
          <Utensils size={15} className="text-accent" />
          Registrar refeição
        </motion.button>
      </div>

      {/* Suas refeições */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display text-base font-semibold">Suas refeições</h2>
        <span className="num text-xs text-textSecondary">
          {todayMeals.length} {todayMeals.length === 1 ? "registro" : "registros"}
        </span>
      </div>

      {todayMeals.length === 0 ? (
        <div className="card-telemetry rounded-2xl p-6 text-center text-xs text-textSecondary">
          Nenhuma refeição registrada hoje. Toque em &ldquo;Registrar refeição&rdquo; acima para começar.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {todayMeals.map((m) => {
            const typeMeta = MEAL_TYPES.find((t) => t.key === m.type) || MEAL_TYPES[0];
            const MealIcon = typeMeta.icon;
            const timeLabel = m.date
              ? new Date(m.date).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
              : "";
            return (
              <div
                key={m.id}
                className="card-telemetry rounded-2xl p-3.5 flex items-center gap-3"
              >
                <div className="w-11 h-11 rounded-xl bg-accent/15 border border-accent/25 flex items-center justify-center shrink-0">
                  <MealIcon size={18} className="text-accent" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-semibold text-sm truncate">{m.name}</p>
                    <span className="num text-[11px] text-textSecondary shrink-0">{timeLabel}</span>
                  </div>
                  <p className="num text-xs text-textSecondary mt-0.5 truncate">
                    {m.calories} kcal · {m.protein || 0}g P · {m.carbs || 0}g C · {m.fat || 0}g G
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="text-textSecondary hover:text-red-400 p-1.5 shrink-0 transition-colors"
                  aria-label="Excluir refeição"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Nova refeição */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowForm(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end z-[70]"
          >
            <motion.div
              initial={{ y: 50 }}
              animate={{ y: 0 }}
              exit={{ y: 50 }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface w-full max-w-[480px] mx-auto rounded-t-2xl p-5 pb-[max(2rem,env(safe-area-inset-bottom))]"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-semibold text-lg">Nova refeição</h3>
                <button onClick={() => setShowForm(false)} className="text-textSecondary">
                  <X size={20} />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 mb-3">
                {MEAL_TYPES.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setForm((f) => ({ ...f, type: t.key }))}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      form.type === t.key
                        ? "bg-accent text-white border-accent"
                        : "bg-surface2 text-textSecondary border-border"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Nome do alimento ou refeição"
                className="w-full bg-surface2 border border-border rounded-xl px-3.5 py-2.5 text-sm mb-3 placeholder:text-textSecondary focus:outline-none focus:border-accent"
              />

              <div className="grid grid-cols-4 gap-2">
                <MiniField
                  label="Kcal"
                  value={form.calories}
                  onChange={(v) => setForm((f) => ({ ...f, calories: v }))}
                />
                <MiniField
                  label="Prot (g)"
                  value={form.protein}
                  onChange={(v) => setForm((f) => ({ ...f, protein: v }))}
                />
                <MiniField
                  label="Carb (g)"
                  value={form.carbs}
                  onChange={(v) => setForm((f) => ({ ...f, carbs: v }))}
                />
                <MiniField
                  label="Gord (g)"
                  value={form.fat}
                  onChange={(v) => setForm((f) => ({ ...f, fat: v }))}
                />
              </div>

              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={handleAdd}
                disabled={!form.name.trim() || !form.calories}
                className="w-full bg-accent text-white font-semibold py-3.5 rounded-2xl mt-4 disabled:opacity-40"
              >
                Adicionar refeição
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MacroRow({ label, value, target, color }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <span className="text-textSecondary truncate">{label}</span>
      </div>
      <span className="num font-semibold shrink-0">
        {value}g <span className="text-textSecondary font-normal">/ {target}g</span>
      </span>
    </div>
  );
}

function MiniField({ label, value, onChange }) {
  return (
    <div>
      <span className="text-[10px] text-textSecondary block mb-1 text-center">{label}</span>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="num w-full bg-surface2 border border-border rounded-xl px-2 py-2 text-sm text-center focus:outline-none focus:border-accent"
      />
    </div>
  );
}
