import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Dumbbell,
  Clock,
  Flame,
  Settings,
  User,
  TrendingUp,
  Play,
  ArrowRight,
  Plus,
  Trophy,
  Lightbulb,
  BarChart2,
} from "lucide-react";
import { db } from "../services/storage";
import { DAY_KEYS, buildWeek, toDateStr } from "../utils/stats";
import { MUSCLE_GROUPS, getMuscleGroup } from "../data/exerciseVisuals";
import { estimateWorkoutCaloriesSimple } from "../utils/calories";
import useToday from "../hooks/useToday";

const DAILY_TIPS = [
  "Mantenha uma boa hidratação durante os treinos para um melhor desempenho!",
  "Priorize a execução controlada antes de aumentar a carga no próximo treino.",
  "Registrar suas cargas ajuda a identificar o momento certo de progredir.",
  "Respeite o tempo de descanso entre séries pesadas para manter a força.",
  "O sono de qualidade é onde o músculo realmente se recupera e cresce.",
];

function formatHoursMinutes(totalMin) {
  if (!totalMin) return "0min";
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

function formatKcal(kcal) {
  return Math.round(kcal).toLocaleString("pt-BR");
}

function estimateWorkoutMinutes(workout) {
  const exs = workout?.exercises || [];
  if (!exs.length) return 30;
  const totalSets = exs.reduce((acc, ex) => acc + (Number(ex.sets) || 3), 0);
  return Math.max(15, Math.round(totalSets * 2.8));
}

function getWorkoutMuscleSummary(workout) {
  const exs = workout?.exercises || [];
  const labels = [];
  exs.forEach((ex) => {
    const key = getMuscleGroup(ex.name);
    const label = MUSCLE_GROUPS[key]?.label;
    if (label && label !== "Geral" && !labels.includes(label)) {
      labels.push(label);
    }
  });
  return labels.length ? labels.slice(0, 5).join(" · ") : "Treino completo";
}

export default function HomePage() {
  const today = useToday();
  const [profile] = useState(() => db.getProfile());
  const [logs] = useState(() => db.getWorkoutLogs());
  const [workouts] = useState(() => db.getWorkouts());
  const [measurements] = useState(() => db.getMeasurements());

  const weeklyGoal = Number(profile.weeklyWorkoutGoal) || 5;

  const { weekStats, trendPct } = useMemo(() => {
    const now = new Date();
    const thisWeekDates = new Set(buildWeek(now).map(toDateStr));
    const prevRef = new Date(now);
    prevRef.setDate(now.getDate() - 7);
    const prevWeekDates = new Set(buildWeek(prevRef).map(toDateStr));

    let count = 0;
    let minutes = 0;
    let calories = 0;
    let prevVolume = 0;
    let currVolume = 0;

    logs.forEach((l) => {
      if (!l.date) return;
      const dStr = toDateStr(new Date(l.date));
      if (thisWeekDates.has(dStr)) {
        count += 1;
        minutes += Number(l.durationMin) || 0;
        calories += Number(l.caloriesBurned) || 0;
        currVolume += Number(l.totalVolume) || 0;
      } else if (prevWeekDates.has(dStr)) {
        prevVolume += Number(l.totalVolume) || 0;
      }
    });

    const pctDiff =
      prevVolume > 0 ? Math.round(((currVolume - prevVolume) / prevVolume) * 100) : null;

    return {
      weekStats: { count, minutes, calories },
      trendPct: pctDiff,
    };
  }, [logs]);

  const nextWorkout = useMemo(() => {
    const todayKey = DAY_KEYS[new Date(today + "T00:00:00").getDay()];
    return workouts.find((w) => w.days?.includes(todayKey)) || workouts[0] || null;
  }, [workouts, today]);

  const nextWorkoutMeta = useMemo(() => {
    if (!nextWorkout) return null;
    const exs = nextWorkout.exercises || [];
    const estMin = estimateWorkoutMinutes(nextWorkout);
    const estKcal = estimateWorkoutCaloriesSimple({
      exerciseNames: exs.map((e) => e.name),
      durationMinutes: estMin,
      weightKg: measurements[0]?.weight,
    });
    return {
      muscles: getWorkoutMuscleSummary(nextWorkout),
      minutes: estMin,
      count: exs.length,
      calories: estKcal,
    };
  }, [nextWorkout, measurements]);

  const progressPct = Math.min(100, Math.round((weekStats.count / weeklyGoal) * 100));
  const progressStatus =
    progressPct >= 100
      ? "meta batida!"
      : progressPct >= 50
      ? "quase lá!"
      : progressPct > 0
      ? "no caminho!"
      : "bora começar!";

  const heroTitle =
    weekStats.count > 0 ? "Você está indo bem." : "Pronto para treinar.";

  const dailyTip = DAILY_TIPS[new Date().getDate() % DAILY_TIPS.length];
  const initials = profile.name?.trim()
    ? profile.name
        .trim()
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0]?.toUpperCase())
        .join("")
    : "";

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
    <div className="relative px-5 pt-5 pb-6 space-y-5">
      {/* Brilho ambiente diagonal no topo */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 h-56 -z-10 max-w-[480px] mx-auto"
        style={{
          background:
            "radial-gradient(85% 90% at 22% 0%, rgb(var(--accent-rgb) / 0.2) 0%, transparent 72%)",
        }}
      />

      {/* Cabeçalho da marca + avatar e configurações */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/35 flex items-center justify-center shadow-[0_0_16px_rgb(var(--accent-rgb)/0.28)]">
            <Dumbbell size={18} className="text-accent -rotate-45" strokeWidth={2.4} />
          </div>
          <span className="font-display text-[22px] font-bold italic tracking-tight">LIFT</span>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/config"
            className="w-9 h-9 rounded-full card-telemetry flex items-center justify-center hover:border-accent/40 transition-colors"
            aria-label="Configurações"
          >
            <Settings size={16} className="text-textSecondary" />
          </Link>
          <Link
            to="/perfil"
            className="relative w-9 h-9 rounded-full bg-surface2 border border-border flex items-center justify-center text-xs font-bold text-textPrimary hover:border-accent/50 transition-colors"
            aria-label="Perfil"
          >
            {initials || <User size={16} className="text-textSecondary" />}
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-accent border-2 border-bg" />
          </Link>
        </div>
      </div>

      {/* Hero banner de motivação com arte de barra/anilhas */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="card-telemetry rounded-2xl p-4 relative overflow-hidden border-accent/20"
        style={{
          background:
            "linear-gradient(115deg, rgb(var(--surface-rgb)) 45%, rgb(var(--accent-rgb) / 0.16) 100%)",
        }}
      >
        <div className="relative z-10 max-w-[70%]">
          <div className="inline-flex items-center gap-1.5 text-accent text-xs font-semibold mb-1.5">
            <Flame size={14} className="fill-accent" />
            <span>Mantenha o foco!</span>
          </div>
          <h1 className="font-display text-[21px] font-bold tracking-tight leading-tight">
            {heroTitle}
          </h1>
          <p className="text-textSecondary text-xs mt-1 leading-relaxed">
            Disciplina hoje, resultado amanhã.
          </p>
        </div>

        {/* Ilustração vetorial de anilhas/barra com iluminação na cor accent */}
        <svg
          aria-hidden
          viewBox="0 0 160 110"
          className="pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 w-36 h-28 opacity-85"
        >
          <defs>
            <linearGradient id="plateGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgb(var(--accent-rgb))" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#08080c" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          {/* Barra */}
          <rect x="6" y="49" width="70" height="12" rx="4" fill="#2a2d3a" />
          <rect x="6" y="49" width="70" height="3" rx="1.5" fill="rgb(var(--accent-rgb))" fillOpacity="0.45" />
          {/* Anilhas em perspectiva */}
          <ellipse cx="122" cy="55" rx="30" ry="44" fill="url(#plateGrad)" stroke="rgb(var(--accent-rgb))" strokeOpacity="0.4" strokeWidth="1.5" />
          <ellipse cx="108" cy="55" rx="28" ry="42" fill="#14151e" stroke="rgb(var(--accent-rgb))" strokeOpacity="0.55" strokeWidth="1.5" />
          <ellipse cx="94" cy="55" rx="24" ry="36" fill="#1a1b26" stroke="rgb(var(--accent-rgb))" strokeOpacity="0.35" strokeWidth="1.2" />
          <ellipse cx="94" cy="55" rx="8" ry="12" fill="#0b0b10" stroke="#3a3d4e" strokeWidth="1.2" />
        </svg>
      </motion.div>

      {/* Seu próximo treino */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-display text-base font-semibold">Seu próximo treino</h2>
          <Link to="/treinos" className="text-accent text-xs font-semibold flex items-center gap-1">
            Ver detalhes <ArrowRight size={13} />
          </Link>
        </div>

        {nextWorkout && nextWorkoutMeta ? (
          <div className="card-telemetry rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0 shadow-[0_0_24px_rgb(var(--accent-rgb)/0.2)]">
              <Dumbbell size={24} className="text-accent" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-display font-bold text-base truncate leading-tight">
                {nextWorkout.name}
              </p>
              <p className="text-textSecondary text-[11px] truncate mt-0.5">
                {nextWorkoutMeta.muscles}
              </p>
              <div className="flex items-center gap-2.5 text-[10px] text-textSecondary num mt-2 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <Clock size={11} /> ~{nextWorkoutMeta.minutes} min
                </span>
                <span className="inline-flex items-center gap-1">
                  <BarChart2 size={11} /> {nextWorkoutMeta.count} exerc.
                </span>
                <span className="inline-flex items-center gap-1">
                  <Flame size={11} /> ~{nextWorkoutMeta.calories} kcal
                </span>
              </div>
            </div>

            <div className="border-l border-border/80 pl-3.5 flex flex-col items-center shrink-0">
              <Link to={`/treinos/${nextWorkout.id}/executar`} className="flex flex-col items-center group">
                <motion.div
                  whileTap={{ scale: 0.92 }}
                  className="w-11 h-11 rounded-full bg-accent text-white flex items-center justify-center shadow-[0_0_20px_rgb(var(--accent-rgb)/0.55)]"
                >
                  <Play size={18} fill="currentColor" className="ml-0.5" />
                </motion.div>
                <span className="text-[11px] font-semibold mt-1.5 text-textPrimary">Iniciar</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="card-telemetry rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center shrink-0">
              <Plus size={24} className="text-accent" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display font-bold text-base truncate">Monte sua rotina</p>
              <p className="text-textSecondary text-xs mt-0.5">
                Crie o treino na hora e já comece a marcar suas séries.
              </p>
            </div>
            <div className="border-l border-border/80 pl-3.5 flex flex-col items-center shrink-0">
              <Link to="/treinos/novo" className="flex flex-col items-center">
                <motion.div
                  whileTap={{ scale: 0.92 }}
                  className="w-11 h-11 rounded-full bg-accent text-white flex items-center justify-center shadow-[0_0_20px_rgb(var(--accent-rgb)/0.55)]"
                >
                  <Play size={18} fill="currentColor" className="ml-0.5" />
                </motion.div>
                <span className="text-[11px] font-semibold mt-1.5 text-textPrimary">Criar</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Resumo da semana */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-display text-base font-semibold">Resumo da semana</h2>
          {trendPct !== null && (
            <span
              className={`num text-xs font-semibold flex items-center gap-1 ${
                trendPct >= 0 ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              <TrendingUp size={13} />
              {trendPct >= 0 ? `+${trendPct}%` : `${trendPct}%`}
            </span>
          )}
        </div>

        <div className="card-telemetry rounded-2xl py-4 px-2 grid grid-cols-3 divide-x divide-border/80">
          <div className="flex flex-col items-center text-center px-1.5">
            <Dumbbell size={16} className="text-accent mb-1.5" />
            <span className="num text-base font-bold leading-none">
              {weekStats.count} / {weeklyGoal}
            </span>
            <span className="text-[10px] text-textSecondary mt-1.5">Treinos realizados</span>
          </div>
          <div className="flex flex-col items-center text-center px-1.5">
            <Clock size={16} className="text-accent mb-1.5" />
            <span className="num text-base font-bold leading-none">
              {formatHoursMinutes(weekStats.minutes)}
            </span>
            <span className="text-[10px] text-textSecondary mt-1.5">Tempo total</span>
          </div>
          <div className="flex flex-col items-center text-center px-1.5">
            <Flame size={16} className="text-accent mb-1.5" />
            <span className="num text-base font-bold leading-none">
              {formatKcal(weekStats.calories)} kcal
            </span>
            <span className="text-[10px] text-textSecondary mt-1.5">Calorias queimadas</span>
          </div>
        </div>
      </div>

      {/* Seu progresso */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="font-display text-base font-semibold">Seu progresso</h2>
          <Link to="/evolucao" className="text-accent text-xs font-semibold flex items-center gap-1">
            Ver mais <ArrowRight size={13} />
          </Link>
        </div>

        <div className="card-telemetry rounded-2xl p-4 flex items-center gap-3.5">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                className="text-surface2"
              />
              <motion.circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                initial={{ strokeDashoffset: ringCircumference }}
                animate={{ strokeDashoffset: ringOffset }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              />
            </svg>
            <span className="absolute num text-sm font-bold">{progressPct}%</span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-textSecondary">Meta semanal</p>
            <p className="font-display text-sm font-bold mt-0.5 mb-2">
              {weekStats.count} de {weeklyGoal} treinos
            </p>
            <div className="h-2 rounded-full bg-surface2 overflow-hidden">
              <motion.div
                className="h-full bg-accent rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              />
            </div>
          </div>

          <div className="border-l border-border/80 pl-3 flex flex-col items-center text-center shrink-0 w-20">
            <Trophy size={18} className="text-textSecondary mb-1" />
            <span className="text-[10px] text-textSecondary leading-tight">Você está</span>
            <span className="text-[11px] text-accent font-semibold leading-tight mt-0.5">
              {progressStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Dica do dia */}
      <div
        className="card-telemetry rounded-2xl p-4 relative overflow-hidden flex items-center justify-between"
        style={{
          background:
            "linear-gradient(120deg, rgb(var(--surface-rgb)) 60%, rgb(var(--accent-rgb) / 0.14) 100%)",
        }}
      >
        <div className="relative z-10 max-w-[76%]">
          <div className="flex items-center gap-1.5 text-accent text-xs font-semibold mb-1">
            <Lightbulb size={14} />
            <span>Dica do dia</span>
          </div>
          <p className="text-xs text-textSecondary leading-relaxed">{dailyTip}</p>
        </div>

        {/* Ilustração minimalista de garrafa/coqueteleira com brilho na cor accent */}
        <svg
          aria-hidden
          viewBox="0 0 80 100"
          className="pointer-events-none absolute right-2 -bottom-2 w-20 h-24 opacity-90"
        >
          <g transform="rotate(-12 40 50)">
            <rect x="28" y="10" width="24" height="8" rx="3" fill="#232532" stroke="rgb(var(--accent-rgb))" strokeOpacity="0.45" />
            <rect x="23" y="18" width="34" height="10" rx="3" fill="#171822" stroke="rgb(var(--accent-rgb))" strokeOpacity="0.3" />
            <rect x="20" y="28" width="40" height="62" rx="9" fill="#101118" stroke="rgb(var(--accent-rgb))" strokeOpacity="0.5" strokeWidth="1.4" />
            <rect x="25" y="34" width="6" height="48" rx="3" fill="rgb(var(--accent-rgb))" fillOpacity="0.22" />
          </g>
        </svg>
      </div>
    </div>
  );
}
