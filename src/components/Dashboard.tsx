'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { Athlete, Coach, EXERCISES, ExerciseName, GymRecord } from '@/types/gym';
import {
  Search,
  UserPlus,
  LogOut,
  Calendar,
  TrendingUp,
  Plus,
  X,
  Dumbbell,
  Percent,
  Eye,
  Trash2,
  Scale,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

interface DashboardProps {
  coach: Coach;
  onLogout: () => void;
}

type SelectedSubject =
  | { type: 'coach'; id: string; name: string }
  | { type: 'athlete'; id: string; name: string };

const PERCENTAGES = [60, 70, 80, 90] as const;

// Formatea YYYY-MM-DD a dd-mm-aaaa sin desfase de zona horaria
function formatDateAR(isoDate: string | null): string {
  if (!isoDate) return 'Sin registros';
  const datePart = isoDate.split('T')[0];
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  return `${day}-${month}-${year}`;
}

// Calcula porcentaje redondeando a 0.5 kg
function calcPct(value: number | null, pct: number): string {
  if (value === null || Number.isNaN(value)) return '-';
  const raw = (value * pct) / 100;
  const rounded = Math.round(raw * 2) / 2;
  return `${rounded}kg`;
}

// Calcula únicamente el valor numérico del IMC
function calculateBMI(heightCm?: number | null, weightKg?: number | null): string | null {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return null;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return bmi.toFixed(1);
}

export default function Dashboard({ coach, onLogout }: DashboardProps) {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [records, setRecords] = useState<GymRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal Nuevo Alumno
  const [showNewAthlete, setShowNewAthlete] = useState(false);
  const [newAthleteName, setNewAthleteName] = useState('');
  const [savingAthlete, setSavingAthlete] = useState(false);

  // Modal Datos Corporales / IMC
  const [bioAthlete, setBioAthlete] = useState<Athlete | null>(null);
  const [heightInput, setHeightInput] = useState('');
  const [weightInput, setWeightInput] = useState('');
  const [savingBio, setSavingBio] = useState(false);

  // Modal Detalle / Carga / Gráfica
  const [selectedSubject, setSelectedSubject] = useState<SelectedSubject | null>(null);
  const [selectedExercise, setSelectedExercise] = useState<ExerciseName>(EXERCISES[0]);
  const [prInput, setPrInput] = useState('');
  const [rmInput, setRmInput] = useState('');
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().split('T')[0]);
  const [savingRecord, setSavingRecord] = useState(false);
  const [deletingAthlete, setDeletingAthlete] = useState(false);
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);

  const fetchData = async () => {
    const [athletesRes, recordsRes] = await Promise.all([
      supabase.from('athletes').select('*').order('full_name', { ascending: true }),
      supabase.from('records').select('*').order('recorded_at', { ascending: true }),
    ]);

    if (athletesRes.data) setAthletes(athletesRes.data as Athlete[]);
    if (recordsRes.data) setRecords(recordsRes.data as GymRecord[]);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      const [athletesRes, recordsRes] = await Promise.all([
        supabase.from('athletes').select('*').order('full_name', { ascending: true }),
        supabase.from('records').select('*').order('recorded_at', { ascending: true }),
      ]);

      if (!active) return;
      if (athletesRes.data) setAthletes(athletesRes.data as Athlete[]);
      if (recordsRes.data) setRecords(recordsRes.data as GymRecord[]);
      setLoading(false);
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  // Calcula mejor PR/RM, último PR/RM registrado y última fecha para un Coach o Alumno
  const getSummaryForSubject = (type: 'coach' | 'athlete', id: string) => {
    const subjectRecords = records.filter((r) =>
      type === 'coach' ? r.coach_owner_id === id : r.athlete_id === id
    );

    let lastDate: string | null = null;
    subjectRecords.forEach((r) => {
      if (!lastDate || r.recorded_at > lastDate) {
        lastDate = r.recorded_at;
      }
    });

    const summaryByExercise = EXERCISES.map((ex) => {
      const exRecords = subjectRecords.filter((r) => r.exercise === ex);

      const bestPr = exRecords.reduce<number | null>(
        (max, r) => (r.pr_kg !== null && (max === null || Number(r.pr_kg) > max) ? Number(r.pr_kg) : max),
        null
      );
      const bestRm = exRecords.reduce<number | null>(
        (max, r) => (r.rm_kg !== null && (max === null || Number(r.rm_kg) > max) ? Number(r.rm_kg) : max),
        null
      );

      // Último PR y último RM registrados cronológicamente
      const prRecords = exRecords.filter((r) => r.pr_kg !== null);
      const rmRecords = exRecords.filter((r) => r.rm_kg !== null);
      const lastPr = prRecords.length > 0 ? Number(prRecords[prRecords.length - 1].pr_kg) : null;
      const lastRm = rmRecords.length > 0 ? Number(rmRecords[rmRecords.length - 1].rm_kg) : null;

      return { exercise: ex, bestPr, bestRm, lastPr, lastRm };
    });

    return { lastDate, summaryByExercise };
  };

  const filteredAthletes = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return athletes;
    return athletes.filter((a) => a.full_name.toLowerCase().includes(term));
  }, [athletes, search]);

  const handleOpenSubject = (subject: SelectedSubject) => {
    const summary = getSummaryForSubject(subject.type, subject.id);
    const firstWithData = summary.summaryByExercise.find(
      (s) => s.lastPr !== null || s.lastRm !== null
    );
    setSelectedExercise(firstWithData?.exercise ?? EXERCISES[0]);
    setSelectedSubject(subject);
  };

  const handleOpenBioModal = (athlete: Athlete) => {
    setBioAthlete(athlete);
    setHeightInput(athlete.height_cm ? String(athlete.height_cm) : '');
    setWeightInput(athlete.weight_kg ? String(athlete.weight_kg) : '');
  };

  const handleSaveBio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bioAthlete) return;

    setSavingBio(true);
    const parsedHeight = heightInput.trim() ? parseFloat(heightInput) : null;
    const parsedWeight = weightInput.trim() ? parseFloat(weightInput) : null;

    const { error } = await supabase
      .from('athletes')
      .update({
        height_cm: parsedHeight,
        weight_kg: parsedWeight,
      })
      .eq('id', bioAthlete.id);

    setSavingBio(false);
    if (!error) {
      setBioAthlete(null);
      fetchData();
    }
  };

  const handleCreateAthlete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAthleteName.trim()) return;
    setSavingAthlete(true);

    const { error } = await supabase.from('athletes').insert({
      full_name: newAthleteName.trim(),
      created_by: coach.id,
    });

    setSavingAthlete(false);
    if (!error) {
      setNewAthleteName('');
      setShowNewAthlete(false);
      fetchData();
    }
  };

  const handleDeleteAthlete = async () => {
    if (!selectedSubject || selectedSubject.type !== 'athlete') return;

    const confirmed = window.confirm(
      `¿Seguro que querés eliminar a "${selectedSubject.name}" y todas sus marcas registradas? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    setDeletingAthlete(true);

    await supabase.from('records').delete().eq('athlete_id', selectedSubject.id);
    const { error } = await supabase.from('athletes').delete().eq('id', selectedSubject.id);

    setDeletingAthlete(false);
    if (!error) {
      setSelectedSubject(null);
      fetchData();
    }
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) return;
    if (!prInput && !rmInput) return;

    setSavingRecord(true);
    const payload = {
      athlete_id: selectedSubject.type === 'athlete' ? selectedSubject.id : null,
      coach_owner_id: selectedSubject.type === 'coach' ? selectedSubject.id : null,
      exercise: selectedExercise,
      pr_kg: prInput ? parseFloat(prInput) : null,
      rm_kg: rmInput ? parseFloat(rmInput) : null,
      recorded_at: dateInput,
      logged_by_coach_id: coach.id,
    };

    const { error } = await supabase.from('records').insert(payload);
    setSavingRecord(false);

    if (!error) {
      setPrInput('');
      setRmInput('');
      fetchData();
    }
  };

  const handleDeleteRecord = async (record: GymRecord) => {
    const label = [
      record.pr_kg !== null ? `PR: ${record.pr_kg}kg` : null,
      record.rm_kg !== null ? `RM: ${record.rm_kg}kg` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    const confirmed = window.confirm(
      `¿Eliminar el registro del ${formatDateAR(record.recorded_at)} (${label}) en ${record.exercise}?`
    );
    if (!confirmed) return;

    setDeletingRecordId(record.id);
    const { error } = await supabase.from('records').delete().eq('id', record.id);
    setDeletingRecordId(null);

    if (!error) {
      fetchData();
    }
  };

  const subjectExerciseRecords = useMemo(() => {
    if (!selectedSubject) return [];
    return records.filter((r) => {
      const matchesOwner =
        selectedSubject.type === 'coach'
          ? r.coach_owner_id === selectedSubject.id
          : r.athlete_id === selectedSubject.id;
      return matchesOwner && r.exercise === selectedExercise;
    });
  }, [records, selectedSubject, selectedExercise]);

  const chartData = useMemo(() => {
    return subjectExerciseRecords.map((r) => ({
      fecha: formatDateAR(r.recorded_at),
      PR: r.pr_kg ? Number(r.pr_kg) : null,
      RM: r.rm_kg ? Number(r.rm_kg) : null,
    }));
  }, [subjectExerciseRecords]);

  const coachSummary = getSummaryForSubject('coach', coach.id);

  const modalSummary = selectedSubject
    ? getSummaryForSubject(selectedSubject.type, selectedSubject.id)
    : null;
  const activeExerciseStats = modalSummary?.summaryByExercise.find(
    (s) => s.exercise === selectedExercise
  );

  // Alumno activo si el modal desplegado es de un atleta
  const selectedAthleteData =
    selectedSubject?.type === 'athlete'
      ? athletes.find((a) => a.id === selectedSubject.id) ?? null
      : null;

  // Vista previa en vivo del IMC dentro del mini-modal
  const previewBMI = calculateBMI(
    heightInput ? parseFloat(heightInput) : null,
    weightInput ? parseFloat(weightInput) : null
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-16">
      {/* Barra superior */}
      <header className="sticky top-0 z-20 bg-zinc-950/90 backdrop-blur border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Dumbbell className="w-6 h-6 text-amber-400" />
            <span className="font-bold text-lg tracking-tight">BOX TRACKER</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-zinc-400 hidden sm:inline">
              Coach: <strong className="text-amber-400">{coach.name}</strong>
            </span>
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 text-sm bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-2 rounded-xl text-zinc-300 transition"
            >
              <LogOut className="w-4 h-4" /> Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6 space-y-8">
        {/* Tarjeta destacada del Coach logueado */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
              Tu Panel Personal (Coach)
            </h2>
          </div>
          <div
            onClick={() =>
              handleOpenSubject({ type: 'coach', id: coach.id, name: `Coach ${coach.name}` })
            }
            className="cursor-pointer bg-gradient-to-br from-zinc-900 to-zinc-900/60 border-2 border-amber-500/40 hover:border-amber-400 rounded-2xl p-5 transition shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  {coach.name}
                  <span className="text-xs bg-amber-500/20 text-amber-300 px-2.5 py-0.5 rounded-full font-medium">
                    Mis Marcas
                  </span>
                </h3>
                <p className="text-xs text-zinc-400 flex items-center gap-1 mt-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Último registro: {formatDateAR(coachSummary.lastDate)}
                </p>
              </div>
              <span className="text-xs bg-zinc-800 text-amber-400 px-3 py-1.5 rounded-xl font-medium flex items-center gap-1">
                <TrendingUp className="w-4 h-4" /> Abrir Ficha y Porcentajes
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {coachSummary.summaryByExercise.map((item) => (
                <div
                  key={item.exercise}
                  className="bg-zinc-950/70 border border-zinc-800/80 rounded-xl p-2.5"
                >
                  <p className="text-xs font-medium text-zinc-400 truncate">{item.exercise}</p>
                  <div className="mt-1.5 flex items-baseline justify-between text-xs">
                    <span className="text-zinc-500">PR:</span>
                    <span className="font-bold text-amber-400">
                      {item.bestPr !== null ? `${item.bestPr} kg` : '-'}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between text-xs mt-0.5">
                    <span className="text-zinc-500">RM:</span>
                    <span className="font-semibold text-zinc-200">
                      {item.bestRm !== null ? `${item.bestRm} kg` : '-'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Buscador y Botón Agregar Alumno */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar alumno por nombre..."
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-amber-400 rounded-xl pl-11 pr-4 py-3 text-sm text-white placeholder-zinc-500 outline-none transition"
              />
            </div>
            <button
              onClick={() => setShowNewAthlete(true)}
              className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold px-5 py-3 rounded-xl flex items-center justify-center gap-2 transition shrink-0"
            >
              <UserPlus className="w-5 h-5" /> Nuevo Alumno
            </button>
          </div>

          {/* Lista compacta de Alumnos (renglones con nombre, datos físicos, botón IMC y botón Ver) */}
          {loading ? (
            <p className="text-center text-zinc-500 py-12">Cargando atletas...</p>
          ) : filteredAthletes.length === 0 ? (
            <div className="text-center py-12 bg-zinc-900/40 border border-zinc-800/60 rounded-2xl">
              <p className="text-zinc-400">
                {search
                  ? 'No se encontraron alumnos con ese nombre.'
                  : 'Todavía no hay alumnos registrados. Hacé clic en "Nuevo Alumno".'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAthletes.map((athlete) => {
                const { lastDate } = getSummaryForSubject('athlete', athlete.id);
                const bmiValue = calculateBMI(athlete.height_cm, athlete.weight_kg);
                const hasAnyBio = athlete.height_cm || athlete.weight_kg;

                return (
                  <div
                    key={athlete.id}
                    onClick={() =>
                      handleOpenSubject({
                        type: 'athlete',
                        id: athlete.id,
                        name: athlete.full_name,
                      })
                    }
                    className="cursor-pointer bg-zinc-900 border border-zinc-800 hover:border-amber-500/50 rounded-xl px-4 py-3.5 transition flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white truncate">
                        {athlete.full_name}
                      </h3>
                      <p className="text-xs text-zinc-400 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        Último registro: {formatDateAR(lastDate)}
                      </p>

                      {/* Resumen directo de Altura, Peso e IMC (sin etiquetas de color) */}
                      {hasAnyBio && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[11px]">
                          {athlete.height_cm && (
                            <span className="bg-zinc-950 border border-zinc-800 text-zinc-300 px-2 py-0.5 rounded-md">
                              Alt: <strong>{(Number(athlete.height_cm) / 100).toFixed(2)} m</strong>
                            </span>
                          )}
                          {athlete.weight_kg && (
                            <span className="bg-zinc-950 border border-zinc-800 text-zinc-300 px-2 py-0.5 rounded-md">
                              Peso: <strong>{athlete.weight_kg} kg</strong>
                            </span>
                          )}
                          {bmiValue && (
                            <span className="bg-zinc-950 border border-zinc-800 text-amber-400 px-2 py-0.5 rounded-md font-semibold">
                              IMC: {bmiValue}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenBioModal(athlete);
                        }}
                        title="Cargar Altura, Peso e IMC"
                        className="bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-semibold text-xs px-3 py-2 rounded-lg flex items-center gap-1.5 transition"
                      >
                        <Scale className="w-3.5 h-3.5 text-amber-400" />
                        <span>IMC</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenSubject({
                            type: 'athlete',
                            id: athlete.id,
                            name: athlete.full_name,
                          });
                        }}
                        className="bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition"
                      >
                        <Eye className="w-3.5 h-3.5" /> Ver
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Modal: Nuevo Alumno */}
      {showNewAthlete && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Registrar Nuevo Alumno</h3>
              <button
                onClick={() => setShowNewAthlete(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAthlete} className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-1.5">Nombre completo</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newAthleteName}
                  onChange={(e) => setNewAthleteName(e.target.value)}
                  placeholder="Ej. Martín Gómez"
                  className="w-full bg-zinc-950 border border-zinc-800 focus:border-amber-400 rounded-xl px-4 py-3 text-white outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewAthlete(false)}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAthlete}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm"
                >
                  {savingAthlete ? 'Guardando...' : 'Guardar Alumno'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Altura, Peso e IMC del Alumno */}
      {bioAthlete && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
                  Datos Corporales
                </span>
                <h3 className="text-lg font-bold text-white">{bioAthlete.full_name}</h3>
              </div>
              <button
                onClick={() => setBioAthlete(null)}
                className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBio} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Altura (cm)</label>
                  <input
                    type="number"
                    step="1"
                    min="80"
                    max="250"
                    value={heightInput}
                    onChange={(e) => setHeightInput(e.target.value)}
                    placeholder="Ej. 175"
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Peso (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="20"
                    max="300"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    placeholder="Ej. 78.5"
                    className="w-full bg-zinc-950 border border-zinc-800 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-white outline-none"
                  />
                </div>
              </div>

              {/* Resultado calculado en tiempo real (solo valor numérico) */}
              <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 flex items-center justify-between">
                <span className="text-xs text-zinc-400 font-medium">IMC Calculado:</span>
                {previewBMI ? (
                  <span className="text-sm font-bold text-amber-400">{previewBMI}</span>
                ) : (
                  <span className="text-xs text-zinc-500">Completá altura y peso</span>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBioAthlete(null)}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingBio}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-sm"
                >
                  {savingBio ? 'Guardando...' : 'Guardar Datos'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Desplegado: Ficha Completa, Porcentajes, Carga de PR/RM y Gráfica */}
      {selectedSubject && modalSummary && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl p-5 sm:p-6 my-6">
            {/* Cabecera del Modal */}
            <div className="flex items-start justify-between gap-2 mb-5">
              <div>
                <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
                  {selectedSubject.type === 'coach' ? 'Ficha de Coach' : 'Ficha de Alumno'}
                </span>
                <h3 className="text-2xl font-bold text-white">{selectedSubject.name}</h3>
                <p className="text-xs text-zinc-400 flex items-center gap-1 mt-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Último registro: {formatDateAR(modalSummary.lastDate)}
                </p>

                {/* Datos físicos también visibles dentro de la ficha desplegada */}
                {selectedAthleteData && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                    {selectedAthleteData.height_cm && (
                      <span className="bg-zinc-950 border border-zinc-800 text-zinc-300 px-2.5 py-0.5 rounded-md">
                        Altura:{' '}
                        <strong>
                          {(Number(selectedAthleteData.height_cm) / 100).toFixed(2)} m
                        </strong>
                      </span>
                    )}
                    {selectedAthleteData.weight_kg && (
                      <span className="bg-zinc-950 border border-zinc-800 text-zinc-300 px-2.5 py-0.5 rounded-md">
                        Peso: <strong>{selectedAthleteData.weight_kg} kg</strong>
                      </span>
                    )}
                    {(() => {
                      const bmiValue = calculateBMI(
                        selectedAthleteData.height_cm,
                        selectedAthleteData.weight_kg
                      );
                      return bmiValue ? (
                        <span className="bg-zinc-950 border border-zinc-800 text-amber-400 px-2.5 py-0.5 rounded-md font-semibold">
                          IMC: {bmiValue}
                        </span>
                      ) : null;
                    })()}
                    <button
                      type="button"
                      onClick={() => handleOpenBioModal(selectedAthleteData)}
                      className="text-amber-400 hover:text-amber-300 underline ml-1 text-[11px]"
                    >
                      Editar datos físicos
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedSubject.type === 'athlete' && (
                  <button
                    type="button"
                    onClick={handleDeleteAthlete}
                    disabled={deletingAthlete}
                    title="Eliminar alumno"
                    className="p-2 rounded-xl bg-red-950/60 border border-red-900/60 text-red-400 hover:bg-red-900/60 hover:text-red-200 transition flex items-center gap-1.5 text-xs font-medium"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {deletingAthlete ? 'Eliminando...' : 'Eliminar Alumno'}
                    </span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedSubject(null)}
                  className="p-2 rounded-xl bg-zinc-800 text-zinc-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Resumen General de Mejores Marcas (PR y RM) */}
            <div className="mb-6">
              <p className="text-xs uppercase tracking-wider text-zinc-400 font-semibold mb-2">
                Mejores Marcas Registradas (PR / RM)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {modalSummary.summaryByExercise.map((item) => {
                  const isActive = item.exercise === selectedExercise;
                  return (
                    <button
                      key={item.exercise}
                      type="button"
                      onClick={() => setSelectedExercise(item.exercise)}
                      className={`text-left rounded-xl p-2.5 border transition ${
                        isActive
                          ? 'bg-zinc-950 border-amber-500'
                          : 'bg-zinc-950/70 border-zinc-800/80 hover:border-zinc-700'
                      }`}
                    >
                      <p className="text-[11px] font-medium text-zinc-400 truncate">
                        {item.exercise}
                      </p>
                      <div className="flex justify-between text-xs mt-1">
                        <span className="text-zinc-500">PR</span>
                        <span className="font-bold text-amber-400">
                          {item.bestPr !== null ? `${item.bestPr}kg` : '-'}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-zinc-500">RM</span>
                        <span className="font-semibold text-zinc-200">
                          {item.bestRm !== null ? `${item.bestRm}kg` : '-'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selector de Ejercicio Activo */}
            <div className="flex flex-wrap gap-2 mb-5">
              {EXERCISES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setSelectedExercise(ex)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                    selectedExercise === ex
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
                  }`}
                >
                  {ex}
                </button>
              ))}
            </div>

            {/* Grilla de Porcentajes (60%, 70%, 80%, 90%) del Último PR y Último RM */}
            {activeExerciseStats && (
              <div className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-4 mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5 text-amber-400" />
                    Porcentajes — {selectedExercise}
                  </span>
                  <span className="text-xs text-zinc-400">
                    Último PR:{' '}
                    <strong className="text-amber-400">
                      {activeExerciseStats.lastPr !== null
                        ? `${activeExerciseStats.lastPr}kg`
                        : '-'}
                    </strong>{' '}
                    · Último RM:{' '}
                    <strong className="text-sky-400">
                      {activeExerciseStats.lastRm !== null
                        ? `${activeExerciseStats.lastRm}kg`
                        : '-'}
                    </strong>
                  </span>
                </div>

                <div className="border border-zinc-800/90 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-5 text-center text-xs border-b border-zinc-800/80 bg-zinc-900/70 text-zinc-400 font-semibold">
                    <div className="py-2 px-2.5 text-left">Tipo</div>
                    {PERCENTAGES.map((pct) => (
                      <div key={pct} className="py-2">
                        {pct}%
                      </div>
                    ))}
                  </div>

                  {/* Fila Último PR */}
                  <div className="grid grid-cols-5 text-center text-xs sm:text-sm border-b border-zinc-800/60 items-center">
                    <div className="py-2.5 px-2.5 text-left text-xs font-bold text-amber-400">
                      Últ. PR
                    </div>
                    {PERCENTAGES.map((pct) => (
                      <div key={pct} className="py-2.5 font-semibold text-amber-300">
                        {calcPct(activeExerciseStats.lastPr, pct)}
                      </div>
                    ))}
                  </div>

                  {/* Fila Último RM */}
                  <div className="grid grid-cols-5 text-center text-xs sm:text-sm items-center">
                    <div className="py-2.5 px-2.5 text-left text-xs font-bold text-sky-400">
                      Últ. RM
                    </div>
                    {PERCENTAGES.map((pct) => (
                      <div key={pct} className="py-2.5 font-semibold text-sky-300">
                        {calcPct(activeExerciseStats.lastRm, pct)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Formulario para registrar nuevo PR / RM */}
            <form
              onSubmit={handleSaveRecord}
              className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 mb-6"
            >
              <p className="text-sm font-semibold text-zinc-200 mb-3">
                Cargar nueva marca en <span className="text-amber-400">{selectedExercise}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">PR (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={prInput}
                    onChange={(e) => setPrInput(e.target.value)}
                    placeholder="Ej. 120"
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-amber-400 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">RM (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={rmInput}
                    onChange={(e) => setRmInput(e.target.value)}
                    placeholder="Ej. 110"
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-amber-400 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Fecha ({formatDateAR(dateInput)})
                  </label>
                  <input
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-amber-400 rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingRecord || (!prInput && !rmInput)}
                className="mt-3 w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-zinc-950 font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                {savingRecord ? 'Guardando marca...' : 'Registrar Marca'}
              </button>
            </form>

            {/* Gráfica de Progreso Histórico */}
            <div className="bg-zinc-950/60 border border-zinc-800 rounded-2xl p-4 mb-6">
              <h4 className="text-sm font-semibold text-zinc-300 mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-400" />
                Progreso Histórico — {selectedExercise} (kg)
              </h4>

              {chartData.length === 0 ? (
                <p className="text-center text-zinc-500 text-sm py-10">
                  Aún no hay registros históricos para {selectedExercise}.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="fecha" stroke="#a1a1aa" fontSize={12} />
                      <YAxis stroke="#a1a1aa" fontSize={12} unit="kg" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#18181b',
                          borderColor: '#3f3f46',
                          borderRadius: '12px',
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="PR"
                        name="PR (kg)"
                        stroke="#fbbf24"
                        strokeWidth={3}
                        dot={{ r: 5 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="RM"
                        name="RM (kg)"
                        stroke="#38bdf8"
                        strokeWidth={3}
                        dot={{ r: 5 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Historial de Mediciones con opción de Eliminar */}
            {subjectExerciseRecords.length > 0 && (
              <div className="bg-zinc-950/60 border border-zinc-800 rounded-2xl p-4">
                <h4 className="text-xs uppercase tracking-wider font-semibold text-zinc-400 mb-3">
                  Mediciones Registradas — {selectedExercise} ({subjectExerciseRecords.length})
                </h4>
                <div className="divide-y divide-zinc-800/80">
                  {[...subjectExerciseRecords].reverse().map((rec) => (
                    <div
                      key={rec.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="text-zinc-400 font-medium">
                          {formatDateAR(rec.recorded_at)}
                        </span>
                        {rec.pr_kg !== null && (
                          <span className="text-amber-400 font-semibold">
                            PR: {rec.pr_kg} kg
                          </span>
                        )}
                        {rec.rm_kg !== null && (
                          <span className="text-sky-400 font-semibold">
                            RM: {rec.rm_kg} kg
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(rec)}
                        disabled={deletingRecordId === rec.id}
                        title="Eliminar esta medición"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-950/50 transition shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}