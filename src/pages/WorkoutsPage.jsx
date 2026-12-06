import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Dumbbell,
  ChevronRight,
  Trash2,
  Library,
  X,
  Check,
  Clock,
  Flame,
  Play,
  Search,
} from "lucide-react";
import { db, uid } from "../services/storage";
import { ALL_TEMPLATE_DAYS } from "../data/workoutTemplates";
import { MUSCLE_GROUPS, getMuscleGroup } from "../data/exerciseVisuals";
import { EQUIPMENT_LABELS, EXERCISE_DATABASE } from "../data/exerciseDatabase";
import { DAY_KEYS } from "../utils/stats";
import { estimateWorkoutCaloriesSimple } from "../utils/calories";
import useToday from "../hooks/useToday";
import ExerciseIcon from "../components/ui/ExerciseIcon";
import BrandHeader from "../components/layout/BrandHeader";

const TABS = [
  { key: "hoje", label: "Hoje" },
  { key: "semana", label: "Semana" },
  { key: "exercicios", label: "Exercícios" },
];

const DAYS_LABEL = { seg: "Seg", ter: "Ter", qua: "Qua", qui: "Qui", sex: "Sex", sab: "Sáb", dom: "Dom" };

const ALL_EXERCISES = Object.entries(EXERCISE_DATABASE).flatMap(([group, list]) =>
  list.map((item) => ({ ...item, group }))
);

function daysText(w) {
  const days = w.days?.length ? w.days : [];
  if (!days.length) return "Sem dia fixo";
  return days.map((d) => DAYS_LABEL[d]).join(", ");
}

function getMuscleSummary(workout) {
  const exs = workout?.exercises || [];
  const labels = [];
  exs.forEach((ex) => {
    const key = getMuscleGroup(ex.name);
    const label = MUSCLE_GROUPS[key]?.label;
    if (label && label !== "Geral" && !labels.includes(label)) {
      labels.push(label);
    }
  });
  return labels.length ? labels.slice(0, 5).join(" · ") : "Treino personalizado";
}

function estimateMinutes(workout) {
  const exs = workout?.exercises || [];
  if (!exs.length) return 30;
  const sets = exs.reduce((acc, ex) => acc + (Number(ex.sets) || 3), 0);
  return Math.max(15, Math.round(sets * 2.8));
}

export default function WorkoutsPage() {
  const today = useToday();
  const [activeTab, setActiveTab] = useState("hoje");
  const [workouts, setWorkouts] = useState([]);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [showLibrary, setShowLibrary] = useState(false);
  const [selectedDays, setSelectedDays] = useState([]);
  const [exerciseSearch, setExerciseSearch] = useState("");

  useEffect(() => {
    const list = db.getWorkouts();
    setWorkouts(list);
    if (list.length) {
      const todayKey = DAY_KEYS[new Date(today + "T00:00:00").getDay()];
      const scheduled = list.find((w) => w.days?.includes(todayKey)) || list[0];
      setSelectedWorkoutId(scheduled.id);
    }
  }, [today]);

  const featuredWorkout = useMemo(() => {
    if (!workouts.length) return null;
    return workouts.find((w) => w.id === selectedWorkoutId) || workouts[0];
  }, [workouts, selectedWorkoutId]);

  const featuredMeta = useMemo(() => {
    if (!featuredWorkout) return null;
    const estMin = estimateMinutes(featuredWorkout);
    const weightKg = db.getMeasurements()[0]?.weight;
    const estKcal = estimateWorkoutCaloriesSimple({
      exerciseNames: (featuredWorkout.exercises || []).map((e) => e.name),
      durationMinutes: estMin,
      weightKg,
    });
    return {
      muscles: getMuscleSummary(featuredWorkout),
      minutes: estMin,
      calories: estKcal,
    };
  }, [featuredWorkout]);

  const filteredExercises = useMemo(() => {
    const q = exerciseSearch.trim().toLowerCase();
    if (!q) return ALL_EXERCISES;
    return ALL_EXERCISES.filter((e) => e.name.toLowerCase().includes(q));
  }, [exerciseSearch]);

  function handleDelete(id) {
    const next = db.deleteWorkout(id);
    setWorkouts(next);
    setConfirmDeleteId(null);
    if (selectedWorkoutId === id) {
      setSelectedWorkoutId(next[0]?.id || null);
    }
  }

  function toggleDaySelection(dayId) {
    setSelectedDays((prev) => (prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId]));
  }

  function addSelectedDays() {
    const chosen = ALL_TEMPLATE_DAYS.filter((d) => selectedDays.includes(d.id));
    chosen.forEach((day) => {
      db.saveWorkout({
        id: uid(),
        name: day.name,
        days: [],
        exercises: day.exercises.map((ex) => ({ ...ex, id: uid() })),
      });
    });
    const next = db.getWorkouts();
    setWorkouts(next);
    if (!selectedWorkoutId && next[0]) setSelectedWorkoutId(next[0].id);
    setSelectedDays([]);
    setShowLibrary(false);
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

      <BrandHeader
        rightSlot={
          <div className="flex items-center gap-1.5">
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={() => setShowLibrary(true)}
              className="h-9 px-2.5 rounded-xl card-telemetry text-textPrimary text-xs font-semibold flex items-center gap-1"
            >
              <Library size={14} className="text-accent" />
              Modelos
            </motion.button>
            <Link to="/treinos/novo">
              <motion.div
                whileTap={{ scale: 0.94 }}
                className="h-9 px-3 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1 shadow-[0_4px_14px_rgb(var(--accent-rgb)/0.38)]"
              >
                <Plus size={14} strokeWidth={2.5} />
                Novo
              </motion.div>
            </Link>
          </div>
        }
      />

      <div className="mb-4">
        <h1 className="font-display text-[26px] font-bold tracking-tight leading-tight">Seu treino</h1>
        <p className="text-textSecondary text-sm mt-1">Prepare-se para superar seus limites.</p>
      </div>

      {/* Sub-abas estilo pílula */}
      <div className="grid grid-cols-3 gap-1.5 bg-surface/70 border border-border/80 rounded-full p-1 mb-5">
        {TABS.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`py-1.5 rounded-full text-xs font-semibold transition-all ${
                active
                  ? "bg-accent text-white shadow-[0_2px_12px_rgb(var(--accent-rgb)/0.45)]"
                  : "text-textSecondary hover:text-textPrimary"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ================= ABA HOJE ================= */}
      {activeTab === "hoje" && (
        <>
          {!featuredWorkout ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="card-telemetry rounded-2xl p-7 text-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center mx-auto mb-3">
                <Dumbbell className="text-accent" size={26} />
              </div>
              <p className="font-display font-semibold text-base mb-1">Nenhum treino criado ainda</p>
              <p className="text-textSecondary text-xs leading-relaxed mb-5">
                Crie um treino na hora e comece a registrar suas séries, ou importe um plano pronto em Modelos.
              </p>
              <div className="flex gap-2.5 justify-center">
                <button
                  onClick={() => setShowLibrary(true)}
                  className="px-4 py-2.5 rounded-xl bg-surface2 border border-border text-xs font-semibold"
                >
                  Ver modelos
                </button>
                <Link
                  to="/treinos/novo"
                  className="px-4 py-2.5 rounded-xl bg-accent text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus size={14} /> Criar treino
                </Link>
              </div>
            </motion.div>
          ) : (
            <div className="space-y-5">
              {/* Seletor rápido caso exista mais de 1 treino */}
              {workouts.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                  {workouts.map((w) => {
                    const selected = w.id === featuredWorkout.id;
                    return (
                      <button
                        key={w.id}
                        onClick={() => setSelectedWorkoutId(w.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap border transition-colors ${
                          selected
                            ? "bg-accent/15 border-accent/45 text-accent"
                            : "bg-surface border-border text-textSecondary"
                        }`}
                      >
                        {w.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Card Hero do treino selecionado */}
              <div
                className="card-telemetry rounded-2xl p-5 border-accent/25"
                style={{
                  background:
                    "radial-gradient(110% 100% at 15% 0%, rgb(var(--accent-rgb) / 0.16) 0%, transparent 65%), rgb(var(--surface-rgb))",
                }}
              >
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-16 h-16 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgb(var(--accent-rgb)/0.25)]">
                    <Dumbbell size={28} className="text-accent -rotate-45" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-lg font-bold leading-tight truncate">
                      {featuredWorkout.name}
                    </h2>
                    <p className="text-textSecondary text-xs mt-1 line-clamp-2">{featuredMeta.muscles}</p>
                    <div className="flex items-center gap-3 text-[11px] text-textSecondary num mt-2">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} /> ~{featuredMeta.minutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Flame size={12} /> ~{featuredMeta.calories} kcal
                      </span>
                    </div>
                  </div>
                </div>

                <Link to={`/treinos/${featuredWorkout.id}/executar`}>
                  <motion.div
                    whileTap={{ scale: 0.98 }}
                    className="w-full py-3.5 rounded-xl bg-accent text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_6px_20px_rgb(var(--accent-rgb)/0.4)]"
                  >
                    <Play size={15} fill="currentColor" />
                    Iniciar treino
                  </motion.div>
                </Link>
              </div>

              {/* Lista Exercícios do treino */}
              <div>
                <h3 className="font-display text-sm font-semibold mb-2.5">Exercícios do treino</h3>
                <div className="space-y-2">
                  {(featuredWorkout.exercises || []).map((ex) => (
                    <Link
                      key={ex.id}
                      to={`/treinos/${featuredWorkout.id}/executar`}
                      className="card-telemetry rounded-2xl p-3.5 flex items-center gap-3 hover:border-accent/40 transition-colors"
                    >
                      <ExerciseIcon name={ex.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-display font-semibold text-sm truncate">{ex.name}</p>
                        <p className="num text-xs text-textSecondary mt-0.5">
                          {ex.sets || 3} × {ex.reps || 12}
                        </p>
                      </div>
                      <ChevronRight size={16} className="text-textSecondary shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ================= ABA SEMANA (TODOS OS TREINOS) ================= */}
      {activeTab === "semana" && (
        <div className="space-y-3">
          {workouts.length === 0 ? (
            <div className="card-telemetry rounded-2xl p-6 text-center text-xs text-textSecondary">
              Você ainda não possui treinos salvos. Toque em &ldquo;+ Novo&rdquo; no topo para criar.
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {workouts.map((w, i) => (
                <motion.div
                  key={w.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2, delay: i * 0.03 }}
                  className="card-telemetry rounded-2xl p-4 flex items-center gap-3"
                >
                  <div className="w-1 self-stretch rounded-full bg-accent/80 shrink-0" />
                  <Link to={`/treinos/${w.id}/executar`} className="flex-1 min-w-0">
                    <p className="font-display font-semibold text-base truncate">{w.name}</p>
                    <p className="text-textSecondary text-xs mt-0.5">
                      {daysText(w)} · {w.exercises?.length || 0} exercícios
                    </p>
                  </Link>

                  {confirmDeleteId === w.id ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleDelete(w.id)}
                        className="text-[11px] font-semibold text-red-400 px-2.5 py-1.5 rounded-lg bg-red-500/15"
                      >
                        Excluir
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[11px] text-textSecondary px-1.5 py-1.5"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <>
                      <Link
                        to={`/treinos/${w.id}/executar`}
                        className="text-accent p-2 rounded-xl bg-accent/10 border border-accent/25"
                        aria-label="Abrir treino"
                      >
                        <Play size={14} fill="currentColor" />
                      </Link>
                      <button
                        onClick={() => setConfirmDeleteId(w.id)}
                        className="text-textSecondary p-2 hover:text-red-400 transition-colors"
                        aria-label="Excluir treino"
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      )}

      {/* ================= ABA EXERCÍCIOS (CATÁLOGO) ================= */}
      {activeTab === "exercicios" && (
        <div className="space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-textSecondary" />
            <input
              type="text"
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
              placeholder="Buscar exercício no catálogo..."
              className="w-full bg-surface border border-border rounded-xl pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:border-accent"
            />
          </div>

          <div className="space-y-2">
            {filteredExercises.map((item) => (
              <div key={item.name} className="card-telemetry rounded-2xl p-3.5 flex items-center gap-3">
                <ExerciseIcon name={item.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="font-display font-semibold text-sm truncate">{item.name}</p>
                  <p className="text-[11px] text-textSecondary mt-0.5">
                    {MUSCLE_GROUPS[item.group]?.label || item.group} · {EQUIPMENT_LABELS[item.equipment]}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Biblioteca de treinos prontos */}
      <AnimatePresence>
        {showLibrary && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLibrary(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end z-50"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface w-full max-w-[480px] mx-auto rounded-t-2xl p-5 pb-8 max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-display font-semibold text-lg">Modelos de treino</h3>
                <button onClick={() => setShowLibrary(false)} className="text-textSecondary">
                  <X size={20} />
                </button>
              </div>
              <p className="text-textSecondary text-xs leading-relaxed mb-4">
                Selecione um ou mais treinos prontos para adicionar ao seu plano. Depois é só editar e treinar na mesma
                tela.
              </p>

              <div className="flex flex-col gap-2.5 mb-5">
                {ALL_TEMPLATE_DAYS.map((day) => {
                  const selected = selectedDays.includes(day.id);
                  const group = MUSCLE_GROUPS[day.tag] || MUSCLE_GROUPS.geral;
                  return (
                    <motion.button
                      key={day.id}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => toggleDaySelection(day.id)}
                      className={`text-left rounded-2xl border p-3.5 transition-colors ${
                        selected ? "bg-accent/10 border-accent" : "bg-surface2 border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{day.name}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span
                              className="text-[9px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded"
                              style={{ color: group.color, backgroundColor: `${group.color}22` }}
                            >
                              {group.label}
                            </span>
                            <span className="text-textSecondary text-[10px]">
                              {day.exercises.length} exercícios · {day.templateTitle}
                            </span>
                          </div>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                            selected ? "bg-accent border-accent text-white" : "border-border text-transparent"
                          }`}
                        >
                          <Check size={12} />
                        </div>
                      </div>
                      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                        {day.exercises.map((ex, ei) => (
                          <ExerciseIcon key={ei} name={ex.name} size="sm" />
                        ))}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <motion.button
                whileTap={{ scale: 0.98 }}
                disabled={selectedDays.length === 0}
                onClick={addSelectedDays}
                className={`w-full font-semibold py-3.5 rounded-2xl transition-opacity ${
                  selectedDays.length === 0 ? "bg-accent/40 text-white/70" : "bg-accent text-white"
                }`}
              >
                {selectedDays.length === 0
                  ? "Selecione ao menos um treino"
                  : `Adicionar ${selectedDays.length} treino${selectedDays.length > 1 ? "s" : ""}`}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
