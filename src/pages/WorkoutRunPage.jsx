import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  X,
  Check,
  Flame,
  Repeat,
  TrendingUp,
  Timer,
  Play,
  Pause,
  SkipForward,
  GripHorizontal,
  Trophy,
  Dumbbell,
  Layers,
  Plus,
  Trash2,
  Save,
  Calendar,
  Search,
  MoreVertical,
  ArrowUp,
  ArrowDown,
  ClipboardList,
} from "lucide-react";
import { db, uid } from "../services/storage";
import { estimateWorkoutCaloriesSimple } from "../utils/calories";
import { MUSCLE_GROUPS, getMuscleGroup } from "../data/exerciseVisuals";
import { EQUIPMENT_LABELS, EXERCISE_DATABASE, suggestAlternatives } from "../data/exerciseDatabase";
import { shouldSuggestLoadIncrease } from "../utils/gymBro";
import { getMotivationalMessage } from "../utils/motivation";
import ExerciseIcon from "../components/ui/ExerciseIcon";
import CountUp from "../components/ui/CountUp";

const DAYS = [
  { key: "seg", label: "Seg" },
  { key: "ter", label: "Ter" },
  { key: "qua", label: "Qua" },
  { key: "qui", label: "Qui" },
  { key: "sex", label: "Sex" },
  { key: "sab", label: "Sáb" },
  { key: "dom", label: "Dom" },
];

const REST_OPTIONS = [
  { value: 0, label: "Desativado" },
  { value: 30, label: "30s" },
  { value: 45, label: "45s" },
  { value: 60, label: "1 min" },
  { value: 90, label: "1m 30s" },
  { value: 120, label: "2 min" },
  { value: 180, label: "3 min" },
];

const ALL_CATALOG_EXERCISES = Object.entries(EXERCISE_DATABASE).flatMap(([group, list]) =>
  list.map((item) => ({ ...item, group }))
);

function buildSetRows(exercises) {
  const rows = {};
  exercises.forEach((ex) => {
    const n = Math.max(1, Number(ex.sets) || 1);
    rows[ex.id] = Array.from({ length: n }, (_, i) => ({
      load: ex.loads?.[i] ?? "",
      reps: ex.repsPerSet?.[i] ?? ex.reps ?? "",
      done: false,
    }));
  });
  return rows;
}

function createExerciseEntry(name) {
  return {
    id: uid(),
    name: name.trim(),
    sets: 3,
    reps: 12,
    loads: ["", "", ""],
    repsPerSet: [12, 12, 12],
    rest: 60,
    notes: "",
  };
}

function notifyRestOver() {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([180, 90, 180]);
    }
  } catch {
    // dispositivo sem suporte a vibração
  }

  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    osc.onended = () => ctx.close();
  } catch {
    // áudio bloqueado sem interação
  }
}

export default function WorkoutRunPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [workoutId, setWorkoutId] = useState(() => id || uid());
  const [workoutName, setWorkoutName] = useState("");
  const [workoutDays, setWorkoutDays] = useState([]);
  const [showDaysPicker, setShowDaysPicker] = useState(false);

  const [sessionExercises, setSessionExercises] = useState([]);
  const [setRows, setSetRows] = useState({});
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [notFound, setNotFound] = useState(false);

  const [savedToast, setSavedToast] = useState(false);
  const [showEmptyFinishPrompt, setShowEmptyFinishPrompt] = useState(false);

  // Cronômetro de descanso (flutuante e arrastável)
  const [restActive, setRestActive] = useState(false);
  const [restPaused, setRestPaused] = useState(false);
  const [restLeft, setRestLeft] = useState(0);
  const [restTotal, setRestTotal] = useState(0);

  // Menu de ações por exercício (⋮), troca e biblioteca estilo Hevy
  const [menuForExId, setMenuForExId] = useState(null);
  const [swapForExId, setSwapForExId] = useState(null);
  const [equipmentFilter, setEquipmentFilter] = useState([]);

  const [showLibrary, setShowLibrary] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryMuscle, setLibraryMuscle] = useState("all");
  const [libraryEquipment, setLibraryEquipment] = useState("all");
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState("");
  const [addedFeedback, setAddedFeedback] = useState({});

  const [review, setReview] = useState(null);

  // ---- Carrega treino existente ou abre rotina nova vazia ----
  useEffect(() => {
    db.clearActiveSession();

    if (!id) {
      setWorkoutId(uid());
      setWorkoutName("");
      setWorkoutDays([]);
      setSessionExercises([]);
      setSetRows({});
      setStartedAt(Date.now());
      setNotFound(false);
      return;
    }

    const w = db.getWorkouts().find((item) => item.id === id);
    if (!w) {
      setNotFound(true);
      return;
    }

    const exs = (w.exercises || []).map((ex) => ({ ...ex }));
    setWorkoutId(w.id);
    setWorkoutName(w.name || "");
    setWorkoutDays(w.days || (w.day && w.day !== "livre" ? [w.day] : []));
    setSessionExercises(exs);
    setSetRows(buildSetRows(exs));
    setStartedAt(Date.now());
    setNotFound(false);
  }, [id]);

  // ---- Duração do treino ----
  useEffect(() => {
    if (review) return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(t);
  }, [startedAt, review]);

  // ---- Cronômetro de descanso ----
  useEffect(() => {
    if (!restActive || restPaused) return;
    if (restLeft <= 0) {
      setRestActive(false);
      notifyRestOver();
      return;
    }
    const t = setTimeout(() => setRestLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [restActive, restPaused, restLeft]);

  // ---- Edição ao vivo de séries e exercícios ----
  const updateSet = useCallback((exId, index, field, value) => {
    setSetRows((prev) => {
      const rows = [...(prev[exId] || [])];
      if (!rows[index]) return prev;
      rows[index] = { ...rows[index], [field]: value };
      return { ...prev, [exId]: rows };
    });
  }, []);

  function toggleSetDone(exId, index) {
    const rows = setRows[exId] || [];
    const row = rows[index];
    if (!row) return;
    const nextDone = !row.done;
    updateSet(exId, index, "done", nextDone);

    if (nextDone) {
      const ex = sessionExercises.find((e) => e.id === exId);
      const rest = ex?.rest === 0 ? 0 : Number(ex?.rest) || 60;
      if (rest > 0) {
        setRestTotal(rest);
        setRestLeft(rest);
        setRestPaused(false);
        setRestActive(true);
      }
    }
  }

  function addSet(exId) {
    setSetRows((prev) => {
      const current = prev[exId] || [];
      const last = current[current.length - 1] || { load: "", reps: 12 };
      return {
        ...prev,
        [exId]: [...current, { load: last.load ?? "", reps: last.reps ?? 12, done: false }],
      };
    });
  }

  function removeSet(exId, index) {
    setSetRows((prev) => {
      const current = prev[exId] || [];
      if (current.length <= 1) return prev;
      return {
        ...prev,
        [exId]: current.filter((_, i) => i !== index),
      };
    });
  }

  function addExerciseToWorkout(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const newEx = createExerciseEntry(trimmed);
    setSessionExercises((prev) => [...prev, newEx]);
    setSetRows((prev) => ({
      ...prev,
      [newEx.id]: buildSetRows([newEx])[newEx.id],
    }));
    setAddedFeedback((prev) => ({ ...prev, [trimmed]: (prev[trimmed] || 0) + 1 }));
  }

  function moveExercise(exId, delta) {
    setSessionExercises((prev) => {
      const idx = prev.findIndex((e) => e.id === exId);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
    setMenuForExId(null);
  }

  function removeExercise(exId) {
    setSessionExercises((prev) => prev.filter((ex) => ex.id !== exId));
    setSetRows((prev) => {
      const next = { ...prev };
      delete next[exId];
      return next;
    });
    setMenuForExId(null);
  }

  function updateExerciseMeta(exId, field, value) {
    setSessionExercises((prev) =>
      prev.map((ex) => (ex.id === exId ? { ...ex, [field]: value } : ex))
    );
  }

  function toggleDay(key) {
    setWorkoutDays((prev) => (prev.includes(key) ? prev.filter((d) => d !== key) : [...prev, key]));
  }

  function swapExercise(exId, altName) {
    setSessionExercises((prev) => prev.map((ex) => (ex.id === exId ? { ...ex, name: altName } : ex)));
    setSwapForExId(null);
    setEquipmentFilter([]);
  }

  function toggleEquipmentFilter(key) {
    setEquipmentFilter((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  // ---- Persistência da rotina a qualquer momento ----
  function buildWorkoutPayload() {
    return {
      id: workoutId,
      name: workoutName.trim() || "Treino sem nome",
      days: workoutDays,
      exercises: sessionExercises.map((ex) => {
        const rows = setRows[ex.id] || [];
        return {
          ...ex,
          sets: rows.length || ex.sets || 1,
          loads: rows.map((r) => r.load),
          repsPerSet: rows.map((r) => r.reps),
        };
      }),
    };
  }

  function handleSaveNow() {
    db.saveWorkout(buildWorkoutPayload());
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  }

  // ---- Histórico por exercício ----
  const historyByExercise = useMemo(() => {
    const map = {};
    sessionExercises.forEach((ex) => {
      map[ex.id] = {
        previous: db.getLastPerformance(ex.name),
        loadTip: shouldSuggestLoadIncrease(ex.name),
      };
    });
    return map;
  }, [sessionExercises]);

  // ---- Progresso e volume ao vivo ----
  const { totalSets, doneSets, liveVolume } = useMemo(() => {
    let total = 0;
    let done = 0;
    let vol = 0;
    Object.values(setRows).forEach((rows) => {
      rows.forEach((r) => {
        total += 1;
        if (r.done) {
          done += 1;
          vol += (Number(r.load) || 0) * (Number(r.reps) || 0);
        }
      });
    });
    return { totalSets: total, doneSets: done, liveVolume: Math.round(vol) };
  }, [setRows]);

  // ---- Botão Concluir no canto superior direito ----
  function handleTopRightFinish() {
    if (doneSets === 0) {
      setShowEmptyFinishPrompt(true);
      return;
    }
    openReview();
  }

  function openReview() {
    const durationMin = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
    let volume = 0;
    let reps = 0;
    let sets = 0;
    const perExercise = [];
    const exerciseNames = [];

    sessionExercises.forEach((ex) => {
      const rows = (setRows[ex.id] || []).filter((r) => r.done);
      if (!rows.length) return;
      exerciseNames.push(ex.name);
      let exVolume = 0;
      let exReps = 0;
      let best = 0;
      rows.forEach((r) => {
        const load = Number(r.load) || 0;
        const rp = Number(r.reps) || 0;
        exVolume += load * rp;
        exReps += rp;
        if (load > best) best = load;
      });
      sets += rows.length;
      volume += exVolume;
      reps += exReps;
      perExercise.push({
        name: ex.name,
        sets: rows.length,
        reps: exReps,
        volume: Math.round(exVolume),
        bestLoad: best,
      });
    });

    const lastMeasurement = db.getMeasurements()[0];
    const calories = estimateWorkoutCaloriesSimple({
      exerciseNames,
      durationMinutes: durationMin,
      weightKg: lastMeasurement?.weight,
    });

    const previousBest = db
      .getWorkoutLogs()
      .filter((l) => l.workoutId === workoutId)
      .reduce((max, l) => Math.max(max, Number(l.totalVolume) || 0), 0);
    const isVolumeRecord = previousBest > 0 && volume > previousBest;

    const completionRate = totalSets ? doneSets / totalSets : 0;
    const message = getMotivationalMessage({ completionRate, isVolumeRecord });

    setReview({
      durationMin,
      sets,
      reps,
      volume: Math.round(volume),
      calories,
      perExercise,
      isVolumeRecord,
      previousBest,
      completionRate,
      message,
    });
  }

  function confirmFinish() {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;

    const finalWorkout = buildWorkoutPayload();
    db.saveWorkout(finalWorkout);
    db.markTrainingDay(todayStr);
    db.addWorkoutLog({
      workoutId: finalWorkout.id,
      workoutName: finalWorkout.name,
      durationMin: review.durationMin,
      caloriesBurned: review.calories,
      totalVolume: review.volume,
      exercises: sessionExercises.map((ex) => {
        const rows = (setRows[ex.id] || []).filter((r) => r.done);
        return {
          name: ex.name,
          setsCompleted: rows.length,
          setsPlanned: (setRows[ex.id] || []).length,
          reps: Number(ex.reps) || 0,
          loadsUsed: rows.map((r) => r.load),
          repsUsed: rows.map((r) => r.reps),
        };
      }),
    });

    db.clearActiveSession();
    navigate("/treinos");
  }

  function saveRoutineOnlyAndExit() {
    db.saveWorkout(buildWorkoutPayload());
    db.clearActiveSession();
    navigate("/treinos");
  }

  function handleExit() {
    db.clearActiveSession();
    navigate(-1);
  }

  // ---- Filtro da biblioteca estilo Hevy ----
  const filteredCatalog = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return ALL_CATALOG_EXERCISES.filter((item) => {
      if (libraryMuscle !== "all" && item.group !== libraryMuscle) return false;
      if (libraryEquipment !== "all" && item.equipment !== libraryEquipment) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [libraryQuery, libraryMuscle, libraryEquipment]);

  if (notFound) {
    return (
      <div className="px-5 pt-6">
        <button onClick={() => navigate("/treinos")} className="text-accent text-sm mb-4 flex items-center gap-1">
          <ArrowLeft size={16} /> Voltar
        </button>
        <p className="text-textSecondary text-sm">Treino não encontrado.</p>
      </div>
    );
  }

  // ===================== TELA DE REVIEW =====================
  if (review) {
    return (
      <div className="px-5 pt-6 pb-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center gap-3 mb-6"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 16 }}
            className="w-16 h-16 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center"
          >
            {review.isVolumeRecord ? (
              <Trophy size={28} className="text-accent" />
            ) : (
              <Check size={28} className="text-accent" />
            )}
          </motion.div>
          <p className="text-[11px] text-textSecondary uppercase tracking-wide font-medium">Treino concluído</p>
          <h1 className="font-display text-2xl font-semibold text-center leading-tight">
            {workoutName.trim() || "Treino"}
          </h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-accent/10 border border-accent/30 rounded-2xl p-4 mb-5"
        >
          <p className="text-sm leading-relaxed text-center">{review.message}</p>
        </motion.div>

        <div className="grid grid-cols-2 gap-3 mb-5">
          <StatCard icon={<Timer size={14} />} label="Duração" value={<><CountUp value={review.durationMin} /> min</>} />
          <StatCard icon={<Layers size={14} />} label="Séries" value={<CountUp value={review.sets} />} />
          <StatCard
            icon={<Dumbbell size={14} />}
            label="Volume total"
            value={<><CountUp value={review.volume} duration={1200} /> kg</>}
          />
          <StatCard
            icon={<Flame size={14} />}
            label="Calorias"
            value={<>~<CountUp value={review.calories} duration={1200} /></>}
          />
        </div>

        {review.isVolumeRecord && (
          <div className="card-telemetry rounded-2xl p-3.5 mb-5 flex items-center gap-2.5 border-accent/40">
            <Trophy size={16} className="text-accent shrink-0" />
            <p className="text-xs leading-relaxed">
              <span className="font-semibold">Novo recorde de volume!</span> Antes seu melhor nesse treino era{" "}
              <span className="num">{review.previousBest} kg</span>.
            </p>
          </div>
        )}

        <p className="text-[11px] text-textSecondary uppercase tracking-wide font-medium mb-2.5">
          Detalhe por exercício
        </p>
        <div className="flex flex-col gap-2 mb-6">
          {review.perExercise.map((ex, i) => (
            <motion.div
              key={ex.name + i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 * i }}
              className="card-telemetry rounded-2xl p-3.5 flex items-center gap-3"
            >
              <ExerciseIcon name={ex.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{ex.name}</p>
                <p className="text-textSecondary text-[11px] num mt-0.5">
                  {ex.sets} séries · {ex.reps} reps · {ex.volume} kg de volume
                </p>
              </div>
              {ex.bestLoad > 0 && (
                <div className="text-right shrink-0">
                  <p className="num text-sm font-bold text-accent">{ex.bestLoad}kg</p>
                  <p className="text-textSecondary text-[9px] uppercase">Melhor</p>
                </div>
              )}
            </motion.div>
          ))}
        </div>

        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={confirmFinish}
          className="w-full bg-accent text-white font-semibold py-4 rounded-2xl shadow-[0_6px_20px_rgb(var(--accent-rgb)/0.35)]"
        >
          Salvar treino e concluir
        </motion.button>
      </div>
    );
  }

  // ===================== TELA ESTILO HEVY: EDITAR + TREINAR =====================
  const swapExercise_ = sessionExercises.find((e) => e.id === swapForExId);
  const swapAlternatives = swapExercise_
    ? suggestAlternatives(
        swapExercise_.name,
        getMuscleGroup(swapExercise_.name),
        4,
        equipmentFilter.length ? equipmentFilter : null
      )
    : [];

  return (
    <div className="pb-28" onClick={() => menuForExId && setMenuForExId(null)}>
      {/* Cabeçalho estilo Hevy: Voltar à esquerda, Salvar + Concluir no canto superior direito */}
      <div className="sticky top-0 z-30 bg-bg/95 backdrop-blur-xl border-b border-border/80">
        <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleExit}
              className="w-9 h-9 rounded-xl bg-surface border border-border flex items-center justify-center text-textSecondary shrink-0"
              aria-label="Voltar"
            >
              <ArrowLeft size={18} />
            </motion.button>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base leading-tight truncate">
                {id ? "Treino" : "Nova rotina"}
              </h1>
              <p className="num text-[11px] text-textSecondary leading-tight">
                {formatClock(elapsed)} · {doneSets}/{totalSets} séries · {liveVolume} kg
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={handleSaveNow}
              className={`h-9 px-3 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                savedToast
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                  : "bg-surface border-border text-textPrimary hover:border-accent/40"
              }`}
              title="Salvar alterações da rotina"
            >
              {savedToast ? <Check size={14} /> : <Save size={13} className="text-accent" />}
              {savedToast ? "Salvo" : "Salvar"}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={handleTopRightFinish}
              className="h-9 px-4 rounded-xl bg-accent text-white font-semibold text-xs flex items-center gap-1.5 shadow-[0_4px_14px_rgb(var(--accent-rgb)/0.38)]"
            >
              <Check size={14} strokeWidth={2.5} />
              Concluir
            </motion.button>
          </div>
        </div>

        {/* Barra de progresso contínua na base do header */}
        <div className="h-[2px] w-full bg-surface2">
          <motion.div
            className="h-full bg-accent"
            initial={false}
            animate={{ width: totalSets ? `${(doneSets / totalSets) * 100}%` : "0%" }}
            transition={{ duration: 0.25 }}
          />
        </div>
      </div>

      <div className="px-4 pt-4 flex flex-col gap-4">
        {/* Bloco Título da Rotina + Resumo compacto estilo Hevy */}
        <div className="card-telemetry rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-medium text-textSecondary uppercase tracking-wide">
              Título da rotina
            </label>
            <button
              onClick={() => setShowDaysPicker((v) => !v)}
              className={`text-[11px] font-medium flex items-center gap-1 transition-colors ${
                workoutDays.length || showDaysPicker ? "text-accent" : "text-textSecondary"
              }`}
            >
              <Calendar size={12} />
              {workoutDays.length ? `${workoutDays.length} dia(s)` : "Agendar dias"}
            </button>
          </div>

          <input
            type="text"
            value={workoutName}
            onChange={(e) => setWorkoutName(e.target.value)}
            placeholder="Ex: PPL (Costas), Treino A..."
            className="w-full bg-bg/80 border border-border rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-accent"
          />

          <AnimatePresence>
            {showDaysPicker && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="grid grid-cols-7 gap-1 pt-3">
                  {DAYS.map((d) => {
                    const active = workoutDays.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        onClick={() => toggleDay(d.key)}
                        className={`py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                          active
                            ? "bg-accent text-white border-accent"
                            : "bg-surface2 text-textSecondary border-border"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Resumo estilo Hevy */}
          <div className="mt-3 pt-3 border-t border-border/70 flex items-center justify-between text-xs">
            <div className="flex items-center gap-4">
              <div>
                <span className="text-textSecondary text-[10px] uppercase block">Exercícios</span>
                <span className="num font-bold text-sm">{sessionExercises.length}</span>
              </div>
              <div>
                <span className="text-textSecondary text-[10px] uppercase block">Total séries</span>
                <span className="num font-bold text-sm">{totalSets}</span>
              </div>
              <div>
                <span className="text-textSecondary text-[10px] uppercase block">Volume</span>
                <span className="num font-bold text-sm text-accent">{liveVolume} kg</span>
              </div>
            </div>
            <button
              onClick={() => setShowLibrary(true)}
              className="text-accent text-xs font-semibold flex items-center gap-1 bg-accent/10 border border-accent/30 px-3 py-1.5 rounded-xl"
            >
              <Plus size={14} />
              Biblioteca
            </button>
          </div>
        </div>

        {/* Lista de exercícios (Cards estilo Hevy) */}
        {sessionExercises.length === 0 ? (
          <div className="card-telemetry rounded-2xl p-7 text-center">
            <div className="w-12 h-12 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center mx-auto mb-3">
              <Dumbbell size={22} className="text-accent" />
            </div>
            <p className="font-display font-semibold text-base mb-1">Comece adicionando exercícios</p>
            <p className="text-textSecondary text-xs leading-relaxed mb-4">
              Monte o treino na hora pela biblioteca, ajuste cargas e já vá marcando as séries conforme treina.
            </p>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowLibrary(true)}
              className="bg-accent text-white font-semibold text-sm px-5 py-3 rounded-xl inline-flex items-center gap-2 shadow-[0_4px_16px_rgb(var(--accent-rgb)/0.35)]"
            >
              <Plus size={16} />
              Adicionar exercício
            </motion.button>
          </div>
        ) : (
          sessionExercises.map((ex, exIdx) => {
            const rows = setRows[ex.id] || [];
            const { previous, loadTip } = historyByExercise[ex.id] || {};
            const exDone = rows.length > 0 && rows.every((r) => r.done);
            const menuOpen = menuForExId === ex.id;
            const currentRest = ex.rest === 0 ? 0 : Number(ex.rest) || 60;

            return (
              <motion.div
                key={ex.id}
                layout
                className={`card-telemetry rounded-2xl p-4 transition-colors ${
                  exDone ? "border-accent/50" : ""
                }`}
              >
                {/* Cabeçalho do exercício: ícone + nome + seletor de descanso + menu ⋮ */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <ExerciseIcon name={ex.name} size="sm" />
                    <p className="font-display font-semibold text-sm leading-tight truncate">{ex.name}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 relative">
                    <div className="flex items-center gap-1 bg-surface2/90 border border-border rounded-lg px-2 py-1">
                      <Timer size={12} className="text-accent shrink-0" />
                      <select
                        value={currentRest}
                        onChange={(e) => updateExerciseMeta(ex.id, "rest", Number(e.target.value))}
                        className="bg-transparent text-[11px] font-medium text-textPrimary focus:outline-none cursor-pointer"
                        aria-label="Cronômetro de descanso"
                      >
                        {REST_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-surface text-textPrimary">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuForExId(menuOpen ? null : ex.id);
                      }}
                      className="w-7 h-7 rounded-lg hover:bg-surface2 flex items-center justify-center text-textSecondary"
                      aria-label="Opções do exercício"
                    >
                      <MoreVertical size={16} />
                    </button>

                    <AnimatePresence>
                      {menuOpen && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.94, y: -4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.94, y: -4 }}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-9 z-40 w-44 bg-surface border border-border rounded-xl shadow-2xl shadow-black/60 py-1.5 text-xs"
                        >
                          <button
                            onClick={() => {
                              setMenuForExId(null);
                              setSwapForExId(ex.id);
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-surface2"
                          >
                            <Repeat size={13} className="text-accent" />
                            Trocar exercício
                          </button>
                          {exIdx > 0 && (
                            <button
                              onClick={() => moveExercise(ex.id, -1)}
                              className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-surface2"
                            >
                              <ArrowUp size={13} className="text-textSecondary" />
                              Mover para cima
                            </button>
                          )}
                          {exIdx < sessionExercises.length - 1 && (
                            <button
                              onClick={() => moveExercise(ex.id, 1)}
                              className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-surface2"
                            >
                              <ArrowDown size={13} className="text-textSecondary" />
                              Mover para baixo
                            </button>
                          )}
                          <button
                            onClick={() => removeExercise(ex.id)}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 text-red-400 hover:bg-surface2"
                          >
                            <Trash2 size={13} />
                            Remover exercício
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Nota fixa estilo Hevy sempre visível e editável inline */}
                <div className="flex items-center gap-2 bg-bg/60 border border-border/80 rounded-xl px-3 py-2 mb-3">
                  <ClipboardList size={14} className="text-textSecondary shrink-0" />
                  <input
                    type="text"
                    value={ex.notes || ""}
                    onChange={(e) => updateExerciseMeta(ex.id, "notes", e.target.value)}
                    placeholder="Adicione uma nota fixada à rotina..."
                    className="w-full bg-transparent text-xs text-textPrimary placeholder:text-textSecondary/60 focus:outline-none"
                  />
                </div>

                {loadTip && (
                  <div className="bg-accent/10 border border-accent/30 rounded-xl p-2.5 mb-3 flex items-start gap-2">
                    <TrendingUp size={14} className="text-accent shrink-0 mt-0.5" />
                    <p className="text-[11px] leading-relaxed">
                      <span className="font-semibold">Hora de subir a carga!</span> Você vem batendo as reps com folga
                      nos últimos treinos.
                    </p>
                  </div>
                )}

                {/* Cabeçalho da tabela de séries */}
                <div className="grid grid-cols-[30px_1fr_1fr_1fr_34px_22px] gap-1.5 items-center mb-1.5 px-1">
                  <span className="text-[10px] font-medium text-textSecondary uppercase">Série</span>
                  <span className="text-[10px] font-medium text-textSecondary uppercase text-center">Anterior</span>
                  <span className="text-[10px] font-medium text-textSecondary uppercase text-center">Kg</span>
                  <span className="text-[10px] font-medium text-textSecondary uppercase text-center">Reps</span>
                  <span />
                  <span />
                </div>

                {/* Linhas zebradas estilo Hevy */}
                <div className="flex flex-col gap-1">
                  {rows.map((row, si) => {
                    const prevLoad = previous?.loads?.[si];
                    const prevReps = previous?.reps?.[si];
                    const prevLabel = prevLoad || prevReps ? `${prevLoad || 0}×${prevReps || 0}` : "—";

                    return (
                      <motion.div
                        key={si}
                        layout
                        className={`grid grid-cols-[30px_1fr_1fr_1fr_34px_22px] gap-1.5 items-center rounded-xl px-1 py-1.5 transition-colors ${
                          row.done
                            ? "bg-accent/15 border border-accent/30"
                            : si % 2 === 0
                            ? "bg-surface2/45 border border-transparent"
                            : "border border-transparent"
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg bg-surface2 border border-border/80 flex items-center justify-center mx-auto">
                          <span className="num text-xs font-semibold">{si + 1}</span>
                        </div>
                        <span className="num text-[11px] text-textSecondary text-center truncate">{prevLabel}</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={row.load}
                          onChange={(e) => updateSet(ex.id, si, "load", e.target.value)}
                          placeholder={prevLoad ? String(prevLoad) : "0"}
                          className="num w-full bg-bg/85 border border-border/90 rounded-lg px-1 py-1.5 text-sm text-center placeholder:text-textSecondary/40 focus:outline-none focus:border-accent"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          value={row.reps}
                          onChange={(e) => updateSet(ex.id, si, "reps", e.target.value)}
                          placeholder={prevReps ? String(prevReps) : "0"}
                          className="num w-full bg-bg/85 border border-border/90 rounded-lg px-1 py-1.5 text-sm text-center placeholder:text-textSecondary/40 focus:outline-none focus:border-accent"
                        />
                        <motion.button
                          whileTap={{ scale: 0.85 }}
                          onClick={() => toggleSetDone(ex.id, si)}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors ${
                            row.done
                              ? "bg-accent border-accent text-white shadow-[0_2px_10px_rgb(var(--accent-rgb)/0.4)]"
                              : "bg-bg/70 border-border text-textSecondary"
                          }`}
                          aria-label={row.done ? "Desmarcar série" : "Marcar série como feita"}
                        >
                          <Check size={15} strokeWidth={3} />
                        </motion.button>
                        <button
                          onClick={() => removeSet(ex.id, si)}
                          disabled={rows.length <= 1}
                          className={`flex items-center justify-center text-textSecondary/60 hover:text-red-400 ${
                            rows.length <= 1 ? "opacity-20 pointer-events-none" : ""
                          }`}
                          aria-label="Remover série"
                        >
                          <X size={14} />
                        </button>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Botão + Adicionar série estilo Hevy */}
                <button
                  onClick={() => addSet(ex.id)}
                  className="w-full mt-3 py-2.5 rounded-xl bg-surface2/80 hover:bg-surface2 text-xs font-semibold text-textPrimary flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus size={14} />
                  Adicionar série
                </button>
              </motion.div>
            );
          })
        )}

        {/* Botão para abrir a Biblioteca de Exercícios */}
        {sessionExercises.length > 0 && (
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowLibrary(true)}
            className="w-full py-3.5 rounded-2xl border border-dashed border-accent/45 bg-accent/8 text-accent font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Plus size={17} />
            Adicionar exercício
          </motion.button>
        )}
      </div>

      {/* ---- Cronômetro de descanso flutuante ---- */}
      <AnimatePresence>
        {restActive && (
          <motion.div
            drag
            dragMomentum={false}
            dragElastic={0.08}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            className="fixed bottom-6 right-4 z-50 cursor-grab active:cursor-grabbing touch-none"
          >
            <div className="card-telemetry border-accent/40 rounded-2xl shadow-xl shadow-black/50 px-3 pt-2 pb-3 w-[148px]">
              <div className="flex items-center justify-center text-textSecondary/50 mb-1">
                <GripHorizontal size={14} />
              </div>
              <div className="relative flex items-center justify-center mb-2">
                <svg viewBox="0 0 100 100" className="w-16 h-16 -rotate-90">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="8" className="text-border" />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 44}
                    animate={{
                      strokeDashoffset: 2 * Math.PI * 44 * (1 - (restTotal ? restLeft / restTotal : 0)),
                    }}
                    transition={{ duration: 0.9, ease: "linear" }}
                  />
                </svg>
                <span className="absolute num text-lg font-bold text-accent">{restLeft}s</span>
              </div>
              <div className="flex items-center justify-center gap-1.5">
                <button
                  onClick={() => setRestPaused((p) => !p)}
                  className="w-8 h-8 rounded-lg bg-surface2 flex items-center justify-center text-textPrimary"
                  aria-label={restPaused ? "Retomar" : "Pausar"}
                >
                  {restPaused ? <Play size={13} fill="currentColor" /> : <Pause size={13} fill="currentColor" />}
                </button>
                <button
                  onClick={() => setRestLeft((s) => s + 15)}
                  className="h-8 px-2 rounded-lg bg-surface2 flex items-center justify-center text-[10px] num font-semibold"
                >
                  +15s
                </button>
                <button
                  onClick={() => setRestActive(false)}
                  className="w-8 h-8 rounded-lg bg-accent text-white flex items-center justify-center"
                  aria-label="Pular descanso"
                >
                  <SkipForward size={13} fill="currentColor" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- Biblioteca de Exercícios estilo Hevy (filtros + multi-adição + personalizado) ---- */}
      <AnimatePresence>
        {showLibrary && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLibrary(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border-t border-border rounded-t-2xl p-5 w-full max-w-[480px] h-[84vh] flex flex-col pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-lg font-semibold">Biblioteca</h2>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowCustomForm((v) => !v)}
                    className="text-accent text-xs font-semibold flex items-center gap-1"
                  >
                    <Plus size={14} />
                    Exercício personalizado
                  </button>
                  <button onClick={() => setShowLibrary(false)} className="text-textSecondary">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {showCustomForm && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden mb-3"
                  >
                    <div className="flex gap-2 bg-surface2 p-2.5 rounded-xl border border-border">
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && customName.trim()) {
                            addExerciseToWorkout(customName);
                            setCustomName("");
                            setShowCustomForm(false);
                          }
                        }}
                        placeholder="Nome do exercício personalizado..."
                        className="flex-1 bg-bg/80 border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-accent"
                      />
                      <button
                        onClick={() => {
                          if (!customName.trim()) return;
                          addExerciseToWorkout(customName);
                          setCustomName("");
                          setShowCustomForm(false);
                        }}
                        className="bg-accent text-white text-xs font-semibold px-3.5 rounded-lg"
                      >
                        Criar
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Filtros estilo Hevy: Equipamento e Músculo */}
              <div className="grid grid-cols-2 gap-2 mb-2.5">
                <select
                  value={libraryEquipment}
                  onChange={(e) => setLibraryEquipment(e.target.value)}
                  className="bg-bg/80 border border-border rounded-xl px-3 py-2 text-xs text-textPrimary focus:outline-none focus:border-accent"
                >
                  <option value="all">Todos equipamentos</option>
                  {Object.entries(EQUIPMENT_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  value={libraryMuscle}
                  onChange={(e) => setLibraryMuscle(e.target.value)}
                  className="bg-bg/80 border border-border rounded-xl px-3 py-2 text-xs text-textPrimary focus:outline-none focus:border-accent"
                >
                  <option value="all">Todos os músculos</option>
                  {Object.entries(MUSCLE_GROUPS)
                    .filter(([key]) => key !== "geral")
                    .map(([key, info]) => (
                      <option key={key} value={key}>
                        {info.label}
                      </option>
                    ))}
                </select>
              </div>

              <div className="relative mb-3">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-textSecondary" />
                <input
                  type="text"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder="Buscar exercícios"
                  className="w-full bg-bg/80 border border-border rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-accent"
                />
              </div>

              <p className="text-[11px] text-textSecondary font-medium mb-2">
                {filteredCatalog.length} {filteredCatalog.length === 1 ? "exercício" : "exercícios"}
              </p>

              <div className="overflow-y-auto flex-1 flex flex-col gap-1.5 pr-0.5">
                {filteredCatalog.map((item) => {
                  const addedCount = addedFeedback[item.name] || 0;
                  const groupLabel = MUSCLE_GROUPS[item.group]?.label || item.group;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center gap-3 bg-surface2/60 hover:bg-surface2 rounded-xl px-3 py-2.5 transition-colors"
                    >
                      <button
                        onClick={() => addExerciseToWorkout(item.name)}
                        className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center shrink-0 shadow-sm shadow-accent/30"
                        aria-label={`Adicionar ${item.name}`}
                      >
                        <Plus size={16} strokeWidth={2.5} />
                      </button>
                      <ExerciseIcon name={item.name} size="sm" />
                      <div className="min-w-0 flex-1 text-left">
                        <p className="text-sm font-medium truncate">{item.name}</p>
                        <p className="text-textSecondary text-[11px]">
                          {groupLabel} · {EQUIPMENT_LABELS[item.equipment]}
                        </p>
                      </div>
                      {addedCount > 0 && (
                        <span className="num text-[11px] font-semibold text-accent bg-accent/15 px-2 py-0.5 rounded-full shrink-0">
                          +{addedCount}
                        </span>
                      )}
                    </div>
                  );
                })}
                {filteredCatalog.length === 0 && (
                  <p className="text-textSecondary text-xs text-center py-6">
                    Nenhum exercício encontrado. Use &ldquo;Exercício personalizado&rdquo; acima para criar.
                  </p>
                )}
              </div>

              <button
                onClick={() => setShowLibrary(false)}
                className="w-full mt-3 py-3 rounded-xl bg-accent text-white font-semibold text-sm"
              >
                Pronto ({sessionExercises.length} no treino)
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- Confirmação quando clica em Concluir sem nenhuma série marcada ---- */}
      <AnimatePresence>
        {showEmptyFinishPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowEmptyFinishPrompt(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border-t border-border rounded-t-2xl p-5 w-full max-w-[480px] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <h3 className="font-display text-base font-semibold mb-1">Nenhuma série marcada ainda</h3>
              <p className="text-textSecondary text-xs leading-relaxed mb-4">
                Marque o ✓ nas séries que você concluiu para registrar o treino no histórico, ou salve apenas a rotina
                para treinar depois.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={saveRoutineOnlyAndExit}
                  className="w-full py-3 rounded-xl bg-accent text-white font-semibold text-sm"
                >
                  Salvar rotina e sair
                </button>
                <button
                  onClick={() => setShowEmptyFinishPrompt(false)}
                  className="w-full py-3 rounded-xl bg-surface2 border border-border text-textPrimary font-medium text-sm"
                >
                  Continuar no treino
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---- Modal de troca de exercício (Gym Bro) ---- */}
      <AnimatePresence>
        {swapForExId && swapExercise_ && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSwapForExId(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface border-t border-border rounded-t-2xl p-5 w-full max-w-[480px] max-h-[80vh] overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <div className="flex items-center justify-between mb-1">
                <h2 className="font-display text-lg font-semibold">Trocar exercício</h2>
                <button onClick={() => setSwapForExId(null)} className="text-textSecondary">
                  <X size={20} />
                </button>
              </div>
              <p className="text-textSecondary text-xs mb-4">Alternativas para o mesmo grupo muscular.</p>

              <p className="text-[10px] text-textSecondary uppercase tracking-wide font-medium mb-2">
                Filtrar por equipamento
              </p>
              <div className="flex flex-wrap gap-2 mb-5">
                {Object.entries(EQUIPMENT_LABELS).map(([key, label]) => {
                  const active = equipmentFilter.includes(key);
                  return (
                    <motion.button
                      key={key}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => toggleEquipmentFilter(key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                        active ? "bg-accent text-white border-accent" : "bg-surface2 text-textSecondary border-border"
                      }`}
                    >
                      {label}
                    </motion.button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2">
                {swapAlternatives.length ? (
                  swapAlternatives.map((alt) => (
                    <motion.button
                      key={alt.name}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => swapExercise(swapForExId, alt.name)}
                      className="flex items-center gap-3 bg-surface2 rounded-xl p-3 text-left"
                    >
                      <ExerciseIcon name={alt.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{alt.name}</p>
                        <p className="text-textSecondary text-[10px]">{EQUIPMENT_LABELS[alt.equipment]}</p>
                      </div>
                    </motion.button>
                  ))
                ) : (
                  <p className="text-textSecondary text-xs text-center py-4">
                    Nenhuma alternativa encontrada com esse filtro.
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function StatCard({ icon, label, value }) {
  return (
    <div className="card-telemetry rounded-2xl p-4 flex flex-col items-center gap-1">
      <span className="text-accent">{icon}</span>
      <span className="num text-xl font-bold">{value}</span>
      <span className="text-[10px] text-textSecondary uppercase tracking-wide text-center">{label}</span>
    </div>
  );
}
