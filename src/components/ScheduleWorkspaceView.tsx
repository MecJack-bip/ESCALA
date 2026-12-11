import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  List,
  Lock,
  Printer,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { CalendarReportView } from './CalendarReportView';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Employee,
  Establishment,
  LaborRegime,
  Role,
  Schedule,
  ScheduleRow,
  Sector,
  SectorColor,
  Shift,
} from '../types';
import {
  createGeneratedSchedule,
  deleteScheduleById,
  finalizeScheduleById,
  readLocalDb,
  StorageMode,
  subscribeLocalDb,
  updateScheduleCellAndStats,
} from '../utils/dataStore';
import {
  computeCoverageFromRows,
  computeDiaristaPlan,
  decodeDayCell,
  encodeDayCell,
  exportScheduleToCsv,
  formatMonthTitle,
  generateMonthlySchedule,
  getBrazilianHolidayName,
  getDaysInMonth,
  minutesToHoursLabel,
  REGIME_META,
  suggestRegimeForMonth,
  validateAndComputeRow,
  WEEKDAY_NAMES_FULL,
  WEEKDAY_NAMES_SHORT,
} from '../utils/scheduleEngine';

interface Props {
  uid: string;
  storageMode: StorageMode;
  establishment: Establishment | null;
  sectors: Sector[];
  roles: Role[];
  shifts: Shift[];
  employees: Employee[];
  schedules: Schedule[];
  onNavigate: (tab: 'establishment' | 'sectors' | 'shifts' | 'employees' | 'legal') => void;
  onLoadExample: () => Promise<void>;
  seedingExample: boolean;
}

const CELL_COLOR_CLASSES: Record<SectorColor, string> = {
  blue: 'bg-blue-50 text-blue-900 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  indigo: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  rose: 'bg-rose-50 text-rose-900 border-rose-200',
  slate: 'bg-slate-100 text-slate-900 border-slate-300',
};

export const ScheduleWorkspaceView: React.FC<Props> = ({
  uid,
  storageMode,
  establishment,
  sectors,
  roles,
  shifts,
  employees,
  schedules,
  onNavigate,
  onLoadExample,
  seedingExample,
}) => {
  const [monthKey, setMonthKey] = useState('2026-12');
  const [regimeOverride, setRegimeOverride] = useState<LaborRegime>('ec141_42h');
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>('');
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [sectorFilter, setSectorFilter] = useState('all');
  const [activeAuditTab, setActiveAuditTab] = useState<'coverage' | 'legal'>('coverage');
  const [scheduleViewMode, setScheduleViewMode] = useState<'daily' | 'grid' | 'calendar'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'daily' : 'grid',
  );
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);

  // Edição manual de célula
  const [editingCell, setEditingCell] = useState<{
    row: ScheduleRow;
    dayIndex: number;
    dayNumber: number;
    weekday: number;
  } | null>(null);
  const [savingCell, setSavingCell] = useState(false);

  // Atualiza regime sugerido ao trocar mês
  useEffect(() => {
    if (establishment) {
      setRegimeOverride(
        establishment.regime === 'clt_44h_acordo'
          ? 'clt_44h_acordo'
          : suggestRegimeForMonth(monthKey),
      );
    } else {
      setRegimeOverride(suggestRegimeForMonth(monthKey));
    }
  }, [monthKey, establishment]);

  // Seleciona automaticamente a escala mais recente
  useEffect(() => {
    if (schedules.length > 0 && !schedules.some((s) => s.id === selectedScheduleId)) {
      setSelectedScheduleId(schedules[0].id);
    } else if (schedules.length === 0) {
      setSelectedScheduleId('');
      setRows([]);
    }
  }, [schedules, selectedScheduleId]);

  const selectedSchedule = useMemo(
    () => schedules.find((s) => s.id === selectedScheduleId) || null,
    [schedules, selectedScheduleId],
  );

  // Carrega linhas da escala selecionada
  useEffect(() => {
    if (!selectedScheduleId || !uid) {
      setRows([]);
      return;
    }

    if (storageMode === 'local') {
      const syncLocal = () => {
        const localRows = readLocalDb().scheduleRows[selectedScheduleId] || [];
        setRows([...localRows].sort((a, b) => a.employeeName.localeCompare(b.employeeName)));
      };
      syncLocal();
      return subscribeLocalDb(syncLocal);
    }

    setLoadingRows(true);
    const path = `schedules/${selectedScheduleId}/rows`;
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(250),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ScheduleRow, 'id'>),
        }));
        list.sort((a, b) => a.employeeName.localeCompare(b.employeeName));
        setRows(list);
        setLoadingRows(false);
      },
      (err) => {
        setLoadingRows(false);
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [selectedScheduleId, uid, storageMode]);

  const canGenerate =
    Boolean(establishment) &&
    sectors.length > 0 &&
    roles.length > 0 &&
    shifts.length > 0 &&
    employees.some((e) => e.active);

  const handleGenerateSchedule = async () => {
    if (!establishment || !canGenerate) return;
    setGenerating(true);

    try {
      const result = generateMonthlySchedule({
        monthKey,
        establishment,
        sectors,
        roles,
        shifts,
        employees,
        regimeOverride,
      });

      const scheduleId = await createGeneratedSchedule(
        storageMode,
        uid,
        {
          monthKey,
          title: `Escala ${formatMonthTitle(monthKey)}`,
          regimeApplied: result.regimeApplied,
          weeklyHoursTarget: result.weeklyHoursTarget,
          divisor: result.divisor,
          totalEmployees: result.rows.length,
          coveragePercent: result.coveragePercent,
          alertsCount: result.alertsCount,
          status: 'draft',
        },
        result.rows,
      );

      setSelectedScheduleId(scheduleId);
    } finally {
      setGenerating(false);
    }
  };

  const handleFinalizeSchedule = async () => {
    if (!selectedSchedule || selectedSchedule.status !== 'draft') return;
    await finalizeScheduleById(storageMode, selectedSchedule.id);
  };

  const handleDeleteSchedule = async () => {
    if (!selectedSchedule) return;
    await deleteScheduleById(
      storageMode,
      selectedSchedule.id,
      rows.map((r) => r.id),
    );
  };

  const handleManualCellAssign = async (newEncodedCell: string) => {
    if (!editingCell || !selectedSchedule || selectedSchedule.status !== 'draft') return;
    const emp = employees.find((e) => e.id === editingCell.row.employeeId);
    if (!emp) return;

    setSavingCell(true);
    try {
      const updatedDays = [...editingCell.row.days];
      updatedDays[editingCell.dayIndex] = newEncodedCell;

      const validation = validateAndComputeRow(
        emp,
        updatedDays,
        selectedSchedule.monthKey,
        selectedSchedule.regimeApplied,
      );

      const simulatedRows = rows.map((r) =>
        r.id === editingCell.row.id
          ? { ...r, days: updatedDays, complianceWarnings: validation.complianceWarnings }
          : r,
      );

      let schedulePatch: { coveragePercent: number; alertsCount: number } | undefined;
      if (establishment) {
        const cov = computeCoverageFromRows({
          monthKey: selectedSchedule.monthKey,
          establishment,
          sectors,
          roles,
          shifts,
          employees,
          rows: simulatedRows,
        });
        const totalRowWarnings = simulatedRows.reduce(
          (acc, r) => acc + r.complianceWarnings.length,
          0,
        );
        const deficits = cov.coverageSlots.filter((s) => s.assigned < s.required).length;
        schedulePatch = {
          coveragePercent: cov.coveragePercent,
          alertsCount: totalRowWarnings + deficits,
        };
      }

      await updateScheduleCellAndStats(
        storageMode,
        selectedSchedule.id,
        editingCell.row.id,
        {
          days: updatedDays,
          totalWorkMinutes: validation.totalWorkMinutes,
          totalRestDays: validation.totalRestDays,
          sundaysWorked: validation.sundaysWorked,
          sundaysOff: validation.sundaysOff,
          complianceWarnings: validation.complianceWarnings,
        },
        schedulePatch,
      );

      setEditingCell(null);
    } finally {
      setSavingCell(false);
    }
  };

  const daysMeta = useMemo(
    () => (selectedSchedule ? getDaysInMonth(selectedSchedule.monthKey) : []),
    [selectedSchedule],
  );

  useEffect(() => {
    setSelectedDayIdx((prev) => {
      if (daysMeta.length === 0) return 0;
      return prev >= daysMeta.length ? 0 : prev;
    });
  }, [daysMeta.length]);

  const sectorMap = useMemo(() => new Map(sectors.map((s) => [s.id, s])), [sectors]);

  const coverageAnalysis = useMemo(() => {
    if (!selectedSchedule || !establishment) {
      return { coverageSlots: [], coveragePercent: 100 };
    }
    return computeCoverageFromRows({
      monthKey: selectedSchedule.monthKey,
      establishment,
      sectors,
      roles,
      shifts,
      employees,
      rows,
    });
  }, [selectedSchedule, establishment, sectors, roles, shifts, employees, rows]);

  const deficitSlots = useMemo(
    () => coverageAnalysis.coverageSlots.filter((s) => s.assigned < s.required),
    [coverageAnalysis],
  );

  const diaristaPlan = useMemo(() => {
    if (!selectedSchedule) {
      return {
        totalDiarias: 0,
        daysWithNeed: 0,
        peakDailyDiaristas: 0,
        needsByDay: new Map(),
        allNeeds: [],
        groupSummaries: [],
      };
    }
    return computeDiaristaPlan({
      monthKey: selectedSchedule.monthKey,
      sectors,
      shifts,
      employees,
      coverageSlots: coverageAnalysis.coverageSlots,
    });
  }, [selectedSchedule, sectors, shifts, employees, coverageAnalysis.coverageSlots]);

  const filteredRows = useMemo(() => {
    if (sectorFilter === 'all') return rows;
    const secName = sectorMap.get(sectorFilter)?.name;
    return rows.filter((r) => r.sectorName === secName);
  }, [rows, sectorFilter, sectorMap]);

  const employeeSectorShifts = useMemo(() => {
    if (!editingCell) return [];
    const emp = employees.find((e) => e.id === editingCell.row.employeeId);
    if (!emp) return [];
    return shifts.filter((s) => s.sectorId === emp.sectorId);
  }, [editingCell, employees, shifts]);

  const activeDayMeta = daysMeta[selectedDayIdx] || daysMeta[0] || null;
  const activeDayStats = useMemo(() => {
    if (!activeDayMeta) return { working: 0, resting: 0, closed: 0, deficits: 0 };
    let working = 0;
    let resting = 0;
    let closed = 0;
    for (const row of filteredRows) {
      const c = decodeDayCell(row.days[selectedDayIdx] || '');
      if (c.type === 'WORK') working++;
      else if (c.type === 'CLOSED') closed++;
      else resting++;
    }
    const deficits = deficitSlots.filter((s) => s.day === activeDayMeta.day).length;
    return { working, resting, closed, deficits };
  }, [activeDayMeta, filteredRows, selectedDayIdx, deficitSlots]);

  return (
    <div className="space-y-6">
      {/* Checklist inicial se faltarem cadastros */}
      {!canGenerate && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Complete os cadastros para gerar sua primeira escala
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Você pode cadastrar os dados manualmente passo a passo ou carregar um modelo completo de demonstração para testar agora.
              </p>
            </div>
            <button
              type="button"
              disabled={seedingExample}
              onClick={onLoadExample}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              {seedingExample ? 'Carregando modelo...' : 'Carregar modelo de exemplo'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {[
              {
                label: '1. Estabelecimento e horários',
                done: Boolean(establishment),
                tab: 'establishment' as const,
              },
              {
                label: '2. Setores e funções',
                done: sectors.length > 0 && roles.length > 0,
                tab: 'sectors' as const,
              },
              {
                label: '3. Turnos e vagas por setor',
                done: shifts.length > 0,
                tab: 'shifts' as const,
              },
              {
                label: '4. Colaboradores ativos',
                done: employees.some((e) => e.active),
                tab: 'employees' as const,
              },
            ].map((step) => (
              <button
                key={step.tab}
                type="button"
                onClick={() => onNavigate(step.tab)}
                className="flex items-center justify-between gap-2 px-4 py-3 text-left border border-slate-200 hover:border-slate-300 rounded-lg bg-slate-50/50 transition-colors"
              >
                <span className="text-xs font-medium text-slate-800">{step.label}</span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    step.done ? 'text-emerald-700 font-semibold' : 'text-amber-700'
                  }`}
                >
                  {step.done ? 'Pronto' : 'Pendente'}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Barra do Gerador */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-end gap-3 sm:gap-4 w-full lg:w-auto">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700" htmlFor="gen-month">
                Mês de referência
              </label>
              <input
                id="gen-month"
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1 sm:min-w-[260px]">
              <label className="block text-xs font-medium text-slate-700" htmlFor="gen-regime">
                Legislação / Enquadramento do mês
              </label>
              <select
                id="gen-regime"
                value={regimeOverride}
                onChange={(e) => setRegimeOverride(e.target.value as LaborRegime)}
                className="w-full px-3 py-2 min-h-[42px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {(Object.keys(REGIME_META) as LaborRegime[]).map((k) => (
                  <option key={k} value={k}>
                    {REGIME_META[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full lg:w-auto">
            {schedules.length > 0 && (
              <select
                aria-label="Escala salva selecionada"
                value={selectedScheduleId}
                onChange={(e) => setSelectedScheduleId(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 min-h-[42px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {schedules.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} · {s.status === 'finalized' ? 'Finalizada' : 'Rascunho'}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={!canGenerate || generating}
              onClick={handleGenerateSchedule}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Calendar className="w-4 h-4" />
              {generating ? 'Gerando escala...' : 'Gerar escala do mês'}
            </button>
          </div>
        </div>
      </section>

      {/* Escala Selecionada */}
      {selectedSchedule ? (
        <>
          {/* KPIs */}
          <section
            className={`grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-xl overflow-hidden ${
              scheduleViewMode === 'calendar' ? 'no-print' : ''
            }`}
          >
            <div className="bg-white p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">Colaboradores na Escala</div>
              <div className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {rows.length}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {selectedSchedule.status === 'finalized' ? 'Escala finalizada' : 'Rascunho editável'}
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">Cobertura dos Turnos</div>
              <div className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {coverageAnalysis.coveragePercent}%
              </div>
              <div
                className={`mt-1 text-xs font-medium ${
                  coverageAnalysis.coveragePercent === 100 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {deficitSlots.length === 0
                  ? 'Todos os turnos atendidos'
                  : `${diaristaPlan.totalDiarias} diária(s) sugerida(s)`}
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">Regime Legal Aplicado</div>
              <div className="mt-1.5 text-base sm:text-lg font-semibold font-mono tabular-nums text-slate-900">
                {selectedSchedule.weeklyHoursTarget}h/sem · Div. {selectedSchedule.divisor}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {REGIME_META[selectedSchedule.regimeApplied].shortLabel}
              </div>
            </div>

            <div className="bg-white p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">Conformidade Trabalhista</div>
              <div className="mt-1.5 flex items-center gap-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {rows.reduce((acc, r) => acc + r.complianceWarnings.length, 0) === 0 ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span className="text-emerald-700">100%</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                    <span className="text-amber-700">
                      {rows.reduce((acc, r) => acc + r.complianceWarnings.length, 0)}
                    </span>
                  </>
                )}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                11h interjornada · 2 DSRs · Art. 386 CLT
              </div>
            </div>
          </section>

          {/* Barra de Modo de Visualização (quando em Relatório Calendário) */}
          {scheduleViewMode === 'calendar' ? (
            <>
              <div className="no-print bg-white border border-slate-200 rounded-xl px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('daily')}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap text-slate-600 hover:text-slate-900"
                  >
                    <List className="w-3.5 h-3.5" />
                    Por Dia
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('grid')}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap text-slate-600 hover:text-slate-900"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    Grade
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('calendar')}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap bg-white text-slate-900 shadow-sm"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Calendário
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedSchedule.status === 'draft' && (
                    <button
                      type="button"
                      onClick={handleFinalizeSchedule}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Finalizar escala
                    </button>
                  )}
                </div>
              </div>

              <CalendarReportView
                schedule={selectedSchedule}
                establishment={establishment}
                sectors={sectors}
                shifts={shifts}
                rows={rows}
                sectorFilter={sectorFilter}
                onSectorFilterChange={setSectorFilter}
                diaristaPlan={diaristaPlan}
              />
            </>
          ) : (
            <>
          {/* Barra da Matriz + Ações */}
          <section className="print-full bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {selectedSchedule.title}
                </h3>
                <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{establishment?.name || 'Estabelecimento'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{REGIME_META[selectedSchedule.regimeApplied].shortLabel}</span>
                  {selectedSchedule.status === 'draft' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-blue-700">
                        Toque em qualquer colaborador/dia para ajuste manual
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                {/* Alternador Por Dia / Grade Completa / Relatório Calendário */}
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('daily')}
                    className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      scheduleViewMode === 'daily'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    Por Dia
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('grid')}
                    className={`inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      scheduleViewMode === 'grid'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    Grade
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleViewMode('calendar')}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap text-slate-600 hover:text-slate-900"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Calendário
                  </button>
                </div>

                <select
                  aria-label="Filtrar grade por setor"
                  value={sectorFilter}
                  onChange={(e) => setSectorFilter(e.target.value)}
                  className="px-3 min-h-[38px] text-xs font-medium border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Todos os setores</option>
                  {sectors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() =>
                    exportScheduleToCsv(selectedSchedule.monthKey, selectedSchedule.title, rows)
                  }
                  className="inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Exportar</span> CSV
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Imprimir /</span> PDF
                </button>

                {selectedSchedule.status === 'draft' && (
                  <button
                    type="button"
                    onClick={handleFinalizeSchedule}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Finalizar escala
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDeleteSchedule}
                  className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] text-xs font-medium text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 rounded-lg whitespace-nowrap"
                  title="Excluir esta escala"
                  aria-label="Excluir esta escala"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Visualização Diária (Mobile-First) ou Grade Mensal Completa */}
            {loadingRows ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Carregando escala mensal...
              </div>
            ) : (
              <>
                {scheduleViewMode === 'daily' && activeDayMeta && (
                  <div className="no-print">
                {/* Seletor horizontal de dias */}
                <div className="flex items-center border-b border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    disabled={selectedDayIdx <= 0}
                    onClick={() => setSelectedDayIdx((i) => Math.max(0, i - 1))}
                    className="min-h-[54px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 border-r border-slate-200 shrink-0"
                    aria-label="Dia anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex-1 flex items-center gap-1.5 overflow-x-auto px-2.5 py-2">
                    {daysMeta.map((d, idx) => {
                      const active = idx === selectedDayIdx;
                      const holiday = getBrazilianHolidayName(d.dateStr);
                      const isSunday = d.weekday === 0;
                      return (
                        <button
                          key={d.day}
                          type="button"
                          onClick={() => setSelectedDayIdx(idx)}
                          className={`min-h-[48px] min-w-[50px] px-2 py-1.5 rounded-lg border text-center transition-colors shrink-0 ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : isSunday
                                ? 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-300'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-xs font-semibold font-mono tabular-nums leading-tight">
                            {String(d.day).padStart(2, '0')}
                          </div>
                          <div
                            className={`text-[10px] leading-tight mt-0.5 ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {WEEKDAY_NAMES_SHORT[d.weekday]}
                            {holiday ? '*' : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={selectedDayIdx >= daysMeta.length - 1}
                    onClick={() =>
                      setSelectedDayIdx((i) => Math.min(daysMeta.length - 1, i + 1))
                    }
                    className="min-h-[54px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 border-l border-slate-200 shrink-0"
                    aria-label="Próximo dia"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Resumo do dia selecionado */}
                <div className="px-4 sm:px-6 py-3 bg-slate-50/40 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-medium text-slate-900">
                    Dia {String(activeDayMeta.day).padStart(2, '0')} ·{' '}
                    {WEEKDAY_NAMES_FULL[activeDayMeta.weekday]}
                    {getBrazilianHolidayName(activeDayMeta.dateStr) && (
                      <span className="text-blue-700 font-normal">
                        {' '}
                        · Feriado: {getBrazilianHolidayName(activeDayMeta.dateStr)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-600">
                    <span>{activeDayStats.working} escalados</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeDayStats.resting} em folga</span>
                    {activeDayStats.deficits > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-medium">
                          {activeDayStats.deficits} déficit(s)
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Lista de colaboradores do dia */}
                <div className="divide-y divide-slate-100">
                  {filteredRows.map((row) => {
                    const cell = decodeDayCell(row.days[selectedDayIdx] || '');
                    const isEditable = selectedSchedule.status === 'draft';
                    return (
                      <button
                        key={row.id}
                        type="button"
                        disabled={!isEditable}
                        onClick={() =>
                          isEditable &&
                          setEditingCell({
                            row,
                            dayIndex: selectedDayIdx,
                            dayNumber: activeDayMeta.day,
                            weekday: activeDayMeta.weekday,
                          })
                        }
                        className={`w-full px-4 sm:px-6 py-3.5 min-h-[64px] flex items-center justify-between gap-3 text-left transition-colors ${
                          isEditable ? 'hover:bg-slate-50 active:bg-slate-100 cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {row.employeeName}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 truncate">
                            {row.sectorName} · {row.roleName}
                            {row.complianceWarnings.length > 0 && (
                              <span className="text-amber-700 font-medium">
                                {' '}
                                · {row.complianceWarnings.length} alerta(s)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          {cell.type === 'WORK' ? (
                            <div
                              className={`px-2.5 py-1.5 rounded-lg border text-right ${
                                CELL_COLOR_CLASSES[cell.sectorColor || 'blue']
                              }`}
                            >
                              <div className="text-xs font-semibold font-mono tabular-nums">
                                {cell.startTime}–{cell.endTime}
                              </div>
                              <div className="text-[11px] opacity-80 truncate max-w-[110px]">
                                {cell.shiftName}
                              </div>
                            </div>
                          ) : (
                            <div
                              className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium ${
                                cell.type === 'CLOSED'
                                  ? 'bg-slate-100 text-slate-500 border-slate-200'
                                  : 'bg-white text-slate-600 border-slate-200'
                              }`}
                            >
                              {cell.type === 'CLOSED'
                                ? 'Fechado'
                                : cell.type === 'DSR_DOM'
                                  ? 'Folga Dom.'
                                  : 'Folga (DSR)'}
                            </div>
                          )}

                          {isEditable && <ChevronRight className="w-4 h-4 text-slate-400" />}
                        </div>
                      </button>
                    );
                  })}
                    </div>
                  </div>
                )}

                <div
                  className={`overflow-x-auto ${
                    scheduleViewMode === 'grid' ? 'block' : 'hidden print:block'
                  }`}
                >
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="sticky left-0 z-10 bg-slate-50 py-2.5 px-4 font-semibold text-slate-700 min-w-[170px] sm:min-w-[200px] border-r border-slate-200">
                        Colaborador / Setor
                      </th>
                      {daysMeta.map((d) => {
                        const holiday = getBrazilianHolidayName(d.dateStr);
                        const isSunday = d.weekday === 0;
                        const isDec16 = d.dateStr === '2026-12-16';
                        return (
                          <th
                            key={d.day}
                            title={
                              holiday
                                ? `Feriado: ${holiday}`
                                : isDec16
                                  ? 'Vigência EC 141/2026 (Fase 1 · 42h)'
                                  : undefined
                            }
                            className={`py-2 px-1.5 text-center font-mono tabular-nums min-w-[46px] border-r border-slate-100 ${
                              isSunday ? 'bg-slate-100/80 text-slate-900 font-semibold' : 'text-slate-600'
                            }`}
                          >
                            <div>{String(d.day).padStart(2, '0')}</div>
                            <div className="text-[10px] font-sans font-normal text-slate-500">
                              {WEEKDAY_NAMES_SHORT[d.weekday]}
                              {holiday ? '*' : ''}
                            </div>
                          </th>
                        );
                      })}
                      <th className="py-2.5 px-3 text-right font-semibold text-slate-700 whitespace-nowrap border-l border-slate-200">
                        Horas
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                        Folgas
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                        Dom. Off
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/50">
                        <td className="sticky left-0 z-10 bg-white py-2.5 px-4 border-r border-slate-200">
                          <div className="font-medium text-slate-900 truncate max-w-[160px] sm:max-w-[190px]">
                            {row.employeeName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[160px] sm:max-w-[190px]">
                            {row.sectorName} · {row.roleName}
                          </div>
                        </td>

                        {daysMeta.map((d, idx) => {
                          const cell = decodeDayCell(row.days[idx] || '');
                          const isEditable = selectedSchedule.status === 'draft';
                          return (
                            <td
                              key={d.day}
                              className={`p-1 text-center border-r border-slate-100 ${
                                d.weekday === 0 ? 'bg-slate-50/60' : ''
                              }`}
                            >
                              <button
                                type="button"
                                disabled={!isEditable}
                                onClick={() =>
                                  isEditable &&
                                  setEditingCell({
                                    row,
                                    dayIndex: idx,
                                    dayNumber: d.day,
                                    weekday: d.weekday,
                                  })
                                }
                                title={
                                  cell.type === 'WORK'
                                    ? `${cell.shiftName}: ${cell.startTime}–${cell.endTime}`
                                    : cell.type === 'CLOSED'
                                      ? 'Estabelecimento fechado'
                                      : 'Descanso Semanal Remunerado (DSR)'
                                }
                                className={`w-full py-1.5 px-1 rounded border text-[10px] font-mono tabular-nums transition-colors ${
                                  cell.type === 'WORK'
                                    ? CELL_COLOR_CLASSES[cell.sectorColor || 'blue']
                                    : cell.type === 'CLOSED'
                                      ? 'bg-slate-100 text-slate-400 border-slate-200'
                                      : 'bg-white text-slate-500 border-slate-200'
                                } ${isEditable ? 'hover:ring-2 hover:ring-blue-500 cursor-pointer' : 'cursor-default'}`}
                              >
                                {cell.type === 'WORK' ? (
                                  <div className="leading-tight">
                                    <div className="font-semibold">{cell.startTime}</div>
                                    <div className="text-[9px] opacity-75 truncate max-w-[40px] mx-auto">
                                      {cell.shiftName?.slice(0, 6)}
                                    </div>
                                  </div>
                                ) : cell.type === 'CLOSED' ? (
                                  'FECH'
                                ) : cell.type === 'DSR_DOM' ? (
                                  'DOM'
                                ) : (
                                  'DSR'
                                )}
                              </button>
                            </td>
                          );
                        })}

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900 border-l border-slate-200 whitespace-nowrap">
                          {minutesToHoursLabel(row.totalWorkMinutes)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {row.totalRestDays}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {row.sundaysOff}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </section>

          {/* Painel de Cobertura & Auditoria Legal */}
          <section className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setActiveAuditTab('coverage')}
                  className={`flex-1 sm:flex-initial px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeAuditTab === 'coverage'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cobertura ({deficitSlots.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAuditTab('legal')}
                  className={`flex-1 sm:flex-initial px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeAuditTab === 'legal'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Auditoria Legal
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('legal')}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline whitespace-nowrap shrink-0"
              >
                Entender regras da EC 141/2026 e Art. 386 CLT
              </button>
            </div>

            {activeAuditTab === 'coverage' ? (
              deficitSlots.length === 0 ? (
                <div className="p-6 sm:p-8 text-center space-y-1.5">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                  <div className="text-sm font-medium text-slate-900">
                    100% das necessidades de turno e setor foram preenchidas no mês
                  </div>
                  <p className="text-xs text-slate-500">
                    Todos os dias úteis, sábados e domingos configurados contam com a equipe mínima solicitada.
                  </p>
                </div>
              ) : (
                <>
                  {/* Banner de Sugestão de Diaristas quando há déficit */}
                  <div className="px-4 sm:px-6 py-3.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-xs text-amber-950">
                      <UserPlus className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">
                          Equipe fixa insuficiente: sugestão de {diaristaPlan.totalDiarias} diária(s) em{' '}
                          {diaristaPlan.daysWithNeed} dia(s) do mês.
                        </span>{' '}
                        <span className="text-amber-800">
                          Veja o calendário completo com as datas exatas para contratar diaristas.
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScheduleViewMode('calendar')}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium text-white bg-amber-700 hover:bg-amber-800 rounded-lg whitespace-nowrap shrink-0"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      Abrir Relatório Calendário
                    </button>
                  </div>

                  {/* Mobile cards para déficits */}
                  <div className="md:hidden divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {deficitSlots.map((slot, idx) => (
                      <div key={`${slot.day}-${slot.shiftId}-${idx}`} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 font-mono tabular-nums">
                            Dia {String(slot.day).padStart(2, '0')} ({WEEKDAY_NAMES_SHORT[slot.weekday]}) · {slot.shiftName}
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            {slot.sectorName} · {slot.roleName}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-xs font-semibold text-red-700">
                            -{slot.required - slot.assigned} vaga(s)
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {slot.assigned}/{slot.required}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop table para déficits */}
                  <div className="hidden md:block overflow-x-auto max-h-80">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                          <th className="py-2.5 px-6">Dia</th>
                          <th className="py-2.5 px-4">Setor / Função</th>
                          <th className="py-2.5 px-4">Turno</th>
                          <th className="py-2.5 px-4 text-right">Necessário</th>
                          <th className="py-2.5 px-4 text-right">Escalado</th>
                          <th className="py-2.5 px-6 text-right">Déficit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {deficitSlots.map((slot, idx) => (
                          <tr key={`${slot.day}-${slot.shiftId}-${idx}`} className="hover:bg-slate-50/60">
                            <td className="py-2.5 px-6 font-mono tabular-nums text-slate-900">
                              Dia {String(slot.day).padStart(2, '0')} ({WEEKDAY_NAMES_SHORT[slot.weekday]})
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">
                              {slot.sectorName} · <span className="text-xs text-slate-500">{slot.roleName}</span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-800">{slot.shiftName}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{slot.required}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums">{slot.assigned}</td>
                            <td className="py-2.5 px-6 text-right font-mono tabular-nums font-semibold text-red-700">
                              -{slot.required - slot.assigned}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            ) : (
              <>
                {/* Mobile cards para auditoria legal */}
                <div className="md:hidden divide-y divide-slate-100 max-h-96 overflow-y-auto">
                  {rows.map((row) => (
                    <div key={row.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {row.employeeName}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            {row.sectorName} · {row.roleName}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums text-xs text-slate-700 shrink-0">
                          <div>{minutesToHoursLabel(row.totalWorkMinutes)}</div>
                          <div className="text-slate-500">
                            {row.totalRestDays} folgas · {row.sundaysOff} dom off
                          </div>
                        </div>
                      </div>
                      {row.complianceWarnings.length === 0 ? (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Conforme (EC 141 · 11h · Art. 386)</span>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {row.complianceWarnings.map((w, i) => (
                            <div
                              key={i}
                              className="flex items-center gap-1.5 text-xs text-amber-800"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                              <span>{w}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop table para auditoria legal */}
                <div className="hidden md:block overflow-x-auto max-h-96">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-6">Colaborador</th>
                        <th className="py-2.5 px-4 text-right">Carga no Mês</th>
                        <th className="py-2.5 px-4 text-right">Folgas (DSR)</th>
                        <th className="py-2.5 px-4 text-right">Dom. Trab / Folga</th>
                        <th className="py-2.5 px-6">Verificação EC 141/2026 & CLT</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-6">
                            <div className="font-medium text-slate-900">{row.employeeName}</div>
                            <div className="text-xs text-slate-500">
                              {row.sectorName} · {row.roleName}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                            {minutesToHoursLabel(row.totalWorkMinutes)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                            {row.totalRestDays}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                            {row.sundaysWorked} / {row.sundaysOff}
                          </td>
                          <td className="py-2.5 px-6">
                            {row.complianceWarnings.length === 0 ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Conforme (2 DSRs/sem · 11h interjornada · Art. 386)
                              </span>
                            ) : (
                              <div className="space-y-1">
                                {row.complianceWarnings.map((w, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center gap-1.5 text-xs text-amber-800"
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                                    <span>{w}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
            </>
          )}
        </>
      ) : (
        canGenerate && (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-base font-semibold text-slate-900">
              Nenhuma escala gerada ainda
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Selecione o mês desejado acima e clique em <strong>Gerar escala do mês</strong> para alocar toda a equipe respeitando folgas, domingos e intervalos legais.
            </p>
          </div>
        )
      )}

      {/* Bottom Sheet (Mobile) / Modal (Desktop) de Edição Manual de Célula */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-xl max-w-md w-full p-5 pb-8 sm:pb-5 space-y-4 shadow-xl max-h-[85vh] flex flex-col">
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto -mt-1 mb-1 shrink-0" />
            <div className="flex items-start justify-between gap-4 shrink-0">
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  Ajuste Manual — Dia {String(editingCell.dayNumber).padStart(2, '0')} (
                  {WEEKDAY_NAMES_SHORT[editingCell.weekday]})
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingCell.row.employeeName} · {editingCell.row.sectorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto">
              <div className="text-xs font-medium text-slate-600">
                Selecione o turno ou folga para este dia:
              </div>

              <div className="space-y-2">
                {employeeSectorShifts.map((sh) => {
                  const emp = employees.find((e) => e.id === editingCell.row.employeeId);
                  const secColor = emp ? sectorMap.get(emp.sectorId)?.color || 'blue' : 'blue';
                  const encoded = encodeDayCell({
                    type: 'WORK',
                    shiftId: sh.id,
                    shiftName: sh.name,
                    startTime: sh.startTime,
                    endTime: sh.endTime,
                    breakMinutes: sh.breakMinutes,
                    sectorColor: secColor,
                  });
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      disabled={savingCell}
                      onClick={() => handleManualCellAssign(encoded)}
                      className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 text-left text-sm border border-slate-200 hover:border-blue-600 hover:bg-blue-50/40 active:bg-blue-50 rounded-lg transition-colors"
                    >
                      <span className="font-medium text-slate-900">{sh.name}</span>
                      <span className="font-mono tabular-nums text-xs text-slate-600">
                        {sh.startTime}–{sh.endTime}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={savingCell}
                  onClick={() =>
                    handleManualCellAssign(
                      encodeDayCell({
                        type: editingCell.weekday === 0 ? 'DSR_DOM' : 'DSR',
                      }),
                    )
                  }
                  className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 text-left text-sm border border-slate-200 hover:border-slate-400 hover:bg-slate-50 active:bg-slate-100 rounded-lg transition-colors"
                >
                  <span className="font-medium text-slate-700">
                    Folga ({editingCell.weekday === 0 ? 'DSR Dominical' : 'DSR Semanal'})
                  </span>
                  <span className="font-mono text-xs text-slate-400">Descanso</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
