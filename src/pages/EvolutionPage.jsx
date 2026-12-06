import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  X,
  Trash2,
  TrendingUp,
  TrendingDown,
  Minus as MinusIcon,
  Calendar,
  Flame,
  Trophy,
  Dumbbell,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { db } from "../services/storage";
import { getAccentColor } from "../services/theme";
import { buildWeek, toDateStr } from "../utils/stats";
import BrandHeader from "../components/layout/BrandHeader";

const TABS = [
  { key: "geral", label: "Geral" },
  { key: "forca", label: "Força" },
  { key: "peso", label: "Peso" },
  { key: "volume", label: "Volume" },
];

const METRICS = [
  { key: "weight", label: "Peso", unit: "kg", short: "Peso" },
  { key: "chest", label: "Peito", unit: "cm", short: "Peito" },
  { key: "arm", label: "Braço", unit: "cm", short: "Braço" },
  { key: "waist", label: "Cintura", unit: "cm", short: "Cintura" },
  { key: "thigh", label: "Coxa", unit: "cm", short: "Coxa" },
];

const GROWTH_IS_GOOD = ["chest", "arm", "thigh"];
const LOWER_IS_GOOD = ["waist"];

function emptyForm() {
  return { weight: "", waist: "", arm: "", chest: "", thigh: "" };
}

function formatCompact(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(Math.round(n));
}

export default function EvolutionPage() {
  const [activeTab, setActiveTab] = useState("geral");
  const [measurements, setMeasurements] = useState([]);
  const [logs, setLogs] = useState([]);
  const [trainingDays, setTrainingDays] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [chartMetric, setChartMetric] = useState("weight");
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    setMeasurements(db.getMeasurements());
    setLogs(db.getWorkoutLogs());
    setTrainingDays(db.getTrainingDays());
  }, []);

  function handleAdd() {
    if (!form.weight) return;
    setMeasurements(db.addMeasurement(form));
    setForm(emptyForm());
    setShowForm(false);
  }

  function handleDelete(id) {
    setMeasurements(db.deleteMeasurement(id));
    setConfirmDelete(null);
  }

  const accentColor = getAccentColor();

  // ---- Dados de frequência nos últimos 30 dias + série semanal ----
  const frequencyStats = useMemo(() => {
    const now = new Date();
    const last30 = new Set();
    const daySet = new Set(trainingDays);
    logs.forEach((l) => {
      if (l.date) daySet.add(toDateStr(new Date(l.date)));
    });

    for (let i = 0; i < 30; i += 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const str = toDateStr(d);
      if (daySet.has(str)) last30.add(str);
    }

    const weeks = Array.from({ length: 5 }, (_, idx) => {
      const ref = new Date(now);
      ref.setDate(now.getDate() - (4 - idx) * 7);
      const wDates = buildWeek(ref).map(toDateStr);
      const hits = wDates.filter((d) => daySet.has(d)).length;
      return { name: `S${idx + 1}`, treinos: hits };
    });

    const pct = Math.round((last30.size / 30) * 100);
    return { count: last30.size, pct, weeks };
  }, [logs, trainingDays]);

  // ---- Calorias e volume por sessão ----
  const caloriesStats = useMemo(() => {
    const total = logs.reduce((acc, l) => acc + (Number(l.caloriesBurned) || 0), 0);
    const bars = [...logs]
      .slice(0, 10)
      .reverse()
      .map((l, idx) => ({
        name: l.date
          ? new Date(l.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
          : `#${idx + 1}`,
        kcal: Number(l.caloriesBurned) || 0,
        volume: Number(l.totalVolume) || 0,
      }));
    return { total, bars };
  }, [logs]);

  // ---- PRs recentes por exercício ----
  const personalRecords = useMemo(() => {
    const map = {};
    logs.forEach((log) => {
      (log.exercises || []).forEach((ex) => {
        const loads = (ex.loadsUsed || []).map((v) => Number(v) || 0).filter((v) => v > 0);
        if (!loads.length) return;
        const maxLoad = Math.max(...loads);
        const existing = map[ex.name];
        if (!existing || maxLoad > existing.bestLoad) {
          map[ex.name] = {
            name: ex.name,
            bestLoad: maxLoad,
            date: log.date,
          };
        }
      });
    });
    return Object.values(map).sort((a, b) => b.bestLoad - a.bestLoad);
  }, [logs]);

  // ---- Tendência de carga média / volume ----
  const volumeTrend = useMemo(() => {
    if (logs.length < 2) return null;
    const recent = logs.slice(0, 3).reduce((s, l) => s + (Number(l.totalVolume) || 0), 0) / Math.min(3, logs.length);
    const older = logs.slice(-3).reduce((s, l) => s + (Number(l.totalVolume) || 0), 0) / Math.min(3, logs.length);
    if (!older) return null;
    return Math.round(((recent - older) / older) * 100);
  }, [logs]);

  // ---- Medidas corporais ----
  const activeMetrics = useMemo(
    () => METRICS.filter((m) => measurements.some((r) => r[m.key])),
    [measurements]
  );

  const chartData = useMemo(() => {
    return [...measurements]
      .reverse()
      .filter((m) => m[chartMetric])
      .map((m) => ({
        date: new Date(m.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        valor: Number(m[chartMetric]),
      }));
  }, [measurements, chartMetric]);

  function statsFor(key) {
    const comValor = measurements.filter((m) => m[key]);
    if (!comValor.length) return null;
    const atual = Number(comValor[0][key]);
    const anterior = comValor[1] ? Number(comValor[1][key]) : null;
    const primeiro = Number(comValor[comValor.length - 1][key]);
    return {
      atual,
      desdeAnterior: anterior !== null ? atual - anterior : null,
      desdeInicio: atual - primeiro,
      registros: comValor.length,
    };
  }

  const metricInfo = METRICS.find((m) => m.key === chartMetric);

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
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setShowForm(true)}
            className="h-9 px-3 rounded-xl bg-accent/15 border border-accent/35 text-accent text-xs font-semibold flex items-center gap-1"
          >
            <Plus size={14} strokeWidth={2.5} />
            Medida
          </motion.button>
        }
      />

      <div className="mb-4">
        <h1 className="font-display text-[26px] font-bold tracking-tight leading-tight">Sua evolução</h1>
        <p className="text-textSecondary text-sm mt-1">Acompanhe seu progresso ao longo do tempo.</p>
      </div>

      {/* Sub-abas estilo pílula */}
      <div className="grid grid-cols-4 gap-1.5 bg-surface/70 border border-border/80 rounded-full p-1 mb-5">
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

      {/* ================= ABA GERAL ================= */}
      {activeTab === "geral" && (
        <div className="space-y-4">
          {/* Frequência de treino */}
          <div className="card-telemetry rounded-2xl p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2 text-xs font-medium text-textSecondary">
                <Calendar size={14} className="text-accent" />
                <span>Frequência de treino</span>
              </div>
              <span className="num text-xs font-semibold text-emerald-400">
                {frequencyStats.count} dias
              </span>
            </div>

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="num text-3xl font-bold leading-none mt-1">{frequencyStats.pct}%</p>
                <p className="text-[11px] text-textSecondary mt-1.5">
                  {frequencyStats.count} de 30 dias
                </p>
              </div>
              <div className="h-16 w-40">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={frequencyStats.weeks} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                    <defs>
                      <linearGradient id="freqGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={accentColor} stopOpacity={0.45} />
                        <stop offset="100%" stopColor={accentColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area
                      type="monotone"
                      dataKey="treinos"
                      stroke={accentColor}
                      strokeWidth={2}
                      fill="url(#freqGrad)"
                      dot={{ r: 2.5, fill: accentColor }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Calorias queimadas */}
          <div className="card-telemetry rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-xs font-medium text-textSecondary">
                <Flame size={14} className="text-accent" />
                <span>Calorias queimadas</span>
              </div>
              <span className="num text-xs font-semibold text-textSecondary">
                {logs.length} {logs.length === 1 ? "sessão" : "sessões"}
              </span>
            </div>

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="num text-3xl font-bold leading-none">{formatCompact(caloriesStats.total)}</p>
                <p className="text-[11px] text-textSecondary mt-1.5">kcal totais</p>
              </div>
              <div className="h-16 w-44">
                {caloriesStats.bars.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={caloriesStats.bars} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                      <Bar dataKey="kcal" fill={accentColor} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-end justify-end text-[11px] text-textSecondary/60">
                    Sem sessões ainda
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sua performance */}
          <div>
            <h2 className="font-display text-base font-semibold mb-2.5 flex items-center gap-2">
              <TrendingUp size={15} className="text-accent" />
              Sua performance
            </h2>
            <div className="card-telemetry rounded-2xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-textSecondary">Evolução média de volume</p>
                <p className="num text-2xl font-bold mt-1">
                  {volumeTrend !== null ? `${volumeTrend >= 0 ? "+" : ""}${volumeTrend}%` : "—"}
                </p>
              </div>
              <div className="h-14 w-36">
                {caloriesStats.bars.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={caloriesStats.bars}>
                      <Line
                        type="monotone"
                        dataKey="volume"
                        stroke={accentColor}
                        strokeWidth={2.5}
                        dot={{ r: 2.5, fill: accentColor }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-end text-[11px] text-textSecondary/60">
                    +2 treinos para comparar
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* PRs recentes */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="font-display text-base font-semibold flex items-center gap-2">
                <Trophy size={15} className="text-accent" />
                PRs recentes
              </h2>
              {personalRecords.length > 0 && (
                <button onClick={() => setActiveTab("forca")} className="text-accent text-xs font-semibold">
                  Ver todos →
                </button>
              )}
            </div>

            {personalRecords.length === 0 ? (
              <div className="card-telemetry rounded-2xl p-4 text-center text-xs text-textSecondary">
                Conclua um treino com cargas preenchidas para ver seus recordes pessoais aqui.
              </div>
            ) : (
              <div className="space-y-2">
                {personalRecords.slice(0, 3).map((pr) => (
                  <div
                    key={pr.name}
                    className="card-telemetry rounded-2xl p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/25 flex items-center justify-center shrink-0">
                        <Dumbbell size={17} className="text-accent" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-sm truncate">{pr.name}</p>
                        <p className="num text-xs text-textSecondary">{pr.bestLoad} kg · Melhor carga</p>
                      </div>
                    </div>
                    <span className="num text-[11px] text-textSecondary shrink-0">
                      {pr.date
                        ? new Date(pr.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= ABA FORÇA (PRs) ================= */}
      {activeTab === "forca" && (
        <div className="space-y-2.5">
          {personalRecords.length === 0 ? (
            <div className="card-telemetry rounded-2xl p-6 text-center text-xs text-textSecondary">
              Nenhum recorde registrado ainda. Preencha os pesos nos seus treinos para acompanhar sua força.
            </div>
          ) : (
            personalRecords.map((pr) => (
              <div key={pr.name} className="card-telemetry rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-accent/15 border border-accent/25 flex items-center justify-center shrink-0">
                    <Trophy size={16} className="text-accent" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-sm truncate">{pr.name}</p>
                    <p className="text-[11px] text-textSecondary">
                      {pr.date
                        ? `Alcançado em ${new Date(pr.date).toLocaleDateString("pt-BR")}`
                        : "Melhor marca"}
                    </p>
                  </div>
                </div>
                <span className="num text-lg font-bold text-accent shrink-0">{pr.bestLoad} kg</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* ================= ABA PESO & MEDIDAS ================= */}
      {activeTab === "peso" && (
        <>
          {measurements.length === 0 ? (
            <div className="card-telemetry rounded-2xl p-7 text-center">
              <div className="w-12 h-12 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center mx-auto mb-3">
                <TrendingUp size={22} className="text-accent" />
              </div>
              <p className="font-display font-semibold mb-1">Nenhuma medida registrada</p>
              <p className="text-textSecondary text-xs leading-relaxed mb-4">
                Registre seu peso e medidas para acompanhar sua evolução corporal no gráfico.
              </p>
              <button
                onClick={() => setShowForm(true)}
                className="bg-accent text-white font-semibold text-xs px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5"
              >
                <Plus size={14} /> Registrar medida
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 mb-4">
                {activeMetrics.map((m) => {
                  const st = statsFor(m.key);
                  if (!st) return null;
                  return (
                    <MetricCard
                      key={m.key}
                      metric={m}
                      stats={st}
                      active={chartMetric === m.key}
                      onSelect={() => setChartMetric(m.key)}
                    />
                  );
                })}
              </div>

              <div className="card-telemetry rounded-2xl p-4 mb-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-textSecondary uppercase tracking-wide">
                    {metricInfo?.label} ao longo do tempo
                  </span>
                  <span className="num text-[10px] text-textSecondary">
                    {chartData.length} {chartData.length === 1 ? "registro" : "registros"}
                  </span>
                </div>

                {chartData.length > 1 ? (
                  <div className="h-44 -ml-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                        <CartesianGrid stroke="rgb(var(--border-rgb))" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tick={{ fill: "rgb(var(--text-secondary-rgb))", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: "rgb(var(--text-secondary-rgb))", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          width={34}
                          domain={["dataMin - 1", "dataMax + 1"]}
                        />
                        <Tooltip
                          contentStyle={{
                            background: "rgb(var(--surface2-rgb))",
                            border: "1px solid rgb(var(--border-rgb))",
                            borderRadius: 10,
                            fontSize: 12,
                          }}
                          formatter={(v) => [`${v} ${metricInfo?.unit}`, metricInfo?.label]}
                        />
                        <Line
                          type="monotone"
                          dataKey="valor"
                          stroke={accentColor}
                          strokeWidth={2.5}
                          dot={{ fill: accentColor, r: 3 }}
                          activeDot={{ r: 5 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-textSecondary/70 text-xs text-center py-8">
                    Registre pelo menos duas vezes para ver o gráfico.
                  </p>
                )}
              </div>

              <h2 className="font-display font-semibold text-sm text-textSecondary uppercase tracking-wide mb-3">
                Histórico
              </h2>
              <div className="flex flex-col gap-2">
                <AnimatePresence initial={false}>
                  {measurements.map((m) => (
                    <motion.div
                      key={m.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                      className="card-telemetry rounded-2xl p-3.5 overflow-hidden"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2 mb-1">
                            <p className="num font-semibold text-sm">{m.weight} kg</p>
                            <p className="text-textSecondary text-[11px]">
                              {new Date(m.date).toLocaleDateString("pt-BR", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-textSecondary text-[11px]">
                            {METRICS.filter((x) => x.key !== "weight" && m[x.key]).map((x) => (
                              <span key={x.key} className="num">
                                {x.short}: {m[x.key]}
                                {x.unit}
                              </span>
                            ))}
                          </div>
                        </div>

                        {confirmDelete === m.id ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => handleDelete(m.id)}
                              className="text-[11px] font-semibold text-red-400 px-2 py-1.5 rounded-md bg-red-500/10"
                            >
                              Excluir
                            </button>
                            <button
                              onClick={() => setConfirmDelete(null)}
                              className="text-[11px] text-textSecondary px-1.5 py-1.5"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDelete(m.id)}
                            className="text-textSecondary p-1.5 shrink-0 hover:text-red-400"
                            aria-label="Excluir registro"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </>
          )}
        </>
      )}

      {/* ================= ABA VOLUME ================= */}
      {activeTab === "volume" && (
        <div className="space-y-4">
          <div className="card-telemetry rounded-2xl p-4">
            <p className="text-xs font-medium text-textSecondary uppercase tracking-wide mb-3">
              Volume por sessão (kg)
            </p>
            {caloriesStats.bars.length > 1 ? (
              <div className="h-44 -ml-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={caloriesStats.bars} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="rgb(var(--border-rgb))" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "rgb(var(--text-secondary-rgb))", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "rgb(var(--text-secondary-rgb))", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={38}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "rgb(var(--surface2-rgb))",
                        border: "1px solid rgb(var(--border-rgb))",
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                      formatter={(v) => [`${v} kg`, "Volume"]}
                    />
                    <Bar dataKey="volume" fill={accentColor} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-textSecondary text-xs text-center py-8">
                Registre pelo menos 2 treinos para visualizar o gráfico de volume.
              </p>
            )}
          </div>

          <div className="space-y-2">
            {logs.slice(0, 10).map((l) => (
              <div key={l.id} className="card-telemetry rounded-2xl p-3.5 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="font-display font-semibold text-sm truncate">{l.workoutName}</p>
                  <p className="text-[11px] text-textSecondary">
                    {new Date(l.date).toLocaleDateString("pt-BR")} · {l.durationMin || 0} min
                  </p>
                </div>
                <span className="num text-sm font-bold text-accent shrink-0">{l.totalVolume || 0} kg</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Formulário de novo registro de medida */}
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
              initial={{ y: 60 }}
              animate={{ y: 0 }}
              exit={{ y: 60 }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-surface w-full max-w-[480px] mx-auto rounded-t-2xl p-5 pb-[max(2rem,env(safe-area-inset-bottom))] max-h-[88vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-semibold text-lg">Novo registro</h3>
                <button onClick={() => setShowForm(false)} className="text-textSecondary">
                  <X size={20} />
                </button>
              </div>

              <div className="flex flex-col gap-3">
                <Field
                  label="Peso (kg)"
                  value={form.weight}
                  onChange={(v) => setForm((f) => ({ ...f, weight: v }))}
                  autoFocus
                />
                <div className="grid grid-cols-2 gap-3">
                  {METRICS.filter((m) => m.key !== "weight").map((m) => (
                    <Field
                      key={m.key}
                      label={`${m.label} (${m.unit})`}
                      value={form[m.key]}
                      onChange={(v) => setForm((f) => ({ ...f, [m.key]: v }))}
                    />
                  ))}
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={handleAdd}
                disabled={!form.weight}
                className="w-full bg-accent text-white font-semibold py-3.5 rounded-2xl mt-4 disabled:opacity-40"
              >
                Salvar registro
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MetricCard({ metric, stats, active, onSelect }) {
  const delta = stats.desdeAnterior;
  const temDelta = delta !== null && Math.abs(delta) > 0.001;

  let deltaColor = "text-textSecondary";
  if (temDelta) {
    if (GROWTH_IS_GOOD.includes(metric.key)) deltaColor = delta > 0 ? "text-accent" : "text-orange-400";
    else if (LOWER_IS_GOOD.includes(metric.key)) deltaColor = delta < 0 ? "text-accent" : "text-orange-400";
  }

  const Icon = !temDelta ? MinusIcon : delta > 0 ? TrendingUp : TrendingDown;

  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={onSelect}
      className={`text-left rounded-2xl p-3.5 border transition-colors ${
        active ? "bg-accent/10 border-accent/50" : "card-telemetry"
      }`}
    >
      <p className="text-[10px] text-textSecondary uppercase tracking-wide mb-1">{metric.label}</p>
      <p className="num text-xl font-bold leading-none">
        {stats.atual}
        <span className="text-textSecondary text-xs font-medium"> {metric.unit}</span>
      </p>
      <div className={`flex items-center gap-1 mt-1.5 ${deltaColor}`}>
        <Icon size={11} strokeWidth={2.5} />
        <span className="num text-[10px] font-medium">
          {temDelta ? `${delta > 0 ? "+" : ""}${delta.toFixed(1)}${metric.unit} vs anterior` : "sem mudança"}
        </span>
      </div>
    </motion.button>
  );
}

function Field({ label, value, onChange, autoFocus }) {
  return (
    <div>
      <span className="text-xs text-textSecondary block mb-1.5">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="num w-full bg-surface2 border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-accent"
      />
    </div>
  );
}
