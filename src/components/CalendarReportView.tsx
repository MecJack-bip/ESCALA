import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  DiaristaPlanSummary,
  Establishment,
  Schedule,
  ScheduleRow,
  Sector,
  SectorColor,
  Shift,
} from '../types';
import {
  decodeDayCell,
  exportDiaristasToCsv,
  getBrazilianHolidayName,
  getDaysInMonth,
  parseOperatingDays,
  REGIME_META,
  WEEKDAY_NAMES_FULL,
  WEEKDAY_NAMES_SHORT,
} from '../utils/scheduleEngine';

interface Props {
  schedule: Schedule;
  establishment: Establishment | null;
  sectors: Sector[];
  shifts: Shift[];
  rows: ScheduleRow[];
  sectorFilter: string;
  onSectorFilterChange: (sectorId: string) => void;
  diaristaPlan: DiaristaPlanSummary;
}

const SHIFT_BORDER_COLORS: Record<SectorColor, string> = {
  blue: 'bg-blue-50/70 border-blue-200 text-blue-950',
  emerald: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
  amber: 'bg-amber-50/70 border-amber-200 text-amber-950',
  indigo: 'bg-indigo-50/70 border-indigo-200 text-indigo-950',
  rose: 'bg-rose-50/70 border-rose-200 text-rose-950',
  slate: 'bg-slate-100/80 border-slate-300 text-slate-900',
};

const RECOMMENDATION_LABELS: Record<
  'diarista_pontual' | 'contrato_intermitente' | 'avaliar_clt',
  { title: string; textClass: string }
> = {
  diarista_pontual: {
    title: 'Diarista eventual (pontual)',
    textClass: 'text-amber-800',
  },
  contrato_intermitente: {
    title: 'Contrato intermitente (Art. 443 §3º CLT)',
    textClass: 'text-blue-800',
  },
  avaliar_clt: {
    title: 'Avaliar contratação CLT fixa',
    textClass: 'text-red-800',
  },
};

export const CalendarReportView: React.FC<Props> = ({
  schedule,
  establishment,
  sectors,
  shifts,
  rows,
  sectorFilter,
  onSectorFilterChange,
  diaristaPlan,
}) => {
  const [showNamesInCalendar, setShowNamesInCalendar] = useState(true);
  const [selectedDay, setSelectedDay] = useState<number>(1);

  const daysMeta = useMemo(() => getDaysInMonth(schedule.monthKey), [schedule.monthKey]);
  const operatingDays = useMemo(
    () => (establishment ? parseOperatingDays(establishment.operatingDays) : []),
    [establishment],
  );
  const sectorMap = useMemo(() => new Map(sectors.map((s) => [s.id, s])), [sectors]);

  const activeSectorName = useMemo(
    () => (sectorFilter === 'all' ? null : sectorMap.get(sectorFilter)?.name || null),
    [sectorFilter, sectorMap],
  );

  const filteredRows = useMemo(() => {
    if (!activeSectorName) return rows;
    return rows.filter((r) => r.sectorName === activeSectorName);
  }, [rows, activeSectorName]);

  const filteredNeeds = useMemo(() => {
    if (sectorFilter === 'all') return diaristaPlan.allNeeds;
    return diaristaPlan.allNeeds.filter((n) => n.sectorId === sectorFilter);
  }, [diaristaPlan.allNeeds, sectorFilter]);

  const filteredGroupSummaries = useMemo(() => {
    if (sectorFilter === 'all') return diaristaPlan.groupSummaries;
    return diaristaPlan.groupSummaries.filter((g) => g.sectorId === sectorFilter);
  }, [diaristaPlan.groupSummaries, sectorFilter]);

  const filteredNeedsByDay = useMemo(() => {
    const map = new Map<number, typeof filteredNeeds>();
    for (const n of filteredNeeds) {
      const list = map.get(n.day) || [];
      list.push(n);
      map.set(n.day, list);
    }
    return map;
  }, [filteredNeeds]);

  const filteredStats = useMemo(() => {
    let totalDiarias = 0;
    let peak = 0;
    filteredNeedsByDay.forEach((list) => {
      const sum = list.reduce((acc, item) => acc + item.diaristasNeeded, 0);
      totalDiarias += sum;
      if (sum > peak) peak = sum;
    });
    return {
      totalDiarias,
      daysWithNeed: filteredNeedsByDay.size,
      peakDailyDiaristas: peak,
    };
  }, [filteredNeedsByDay]);

  // Monta matriz semanal (Domingo = 0 .. Sábado = 6) para o formato de calendário mensal
  const calendarWeeks = useMemo(() => {
    if (daysMeta.length === 0) return [];
    const leadingBlanks = daysMeta[0].weekday;
    const cells: (typeof daysMeta[number] | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) cells.push(null);
    daysMeta.forEach((d) => cells.push(d));
    while (cells.length % 7 !== 0) cells.push(null);

    const weeks: (typeof daysMeta[number] | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [daysMeta]);

  // Agrupamento dos colaboradores por turno em cada dia
  const dayDataMap = useMemo(() => {
    const map = new Map<
      number,
      {
        isClosed: boolean;
        shiftGroups: {
          shiftId: string;
          shiftName: string;
          startTime: string;
          endTime: string;
          sectorColor: SectorColor;
          employees: { name: string; sectorName: string; roleName: string }[];
        }[];
        restingEmployees: { name: string; sectorName: string; type: 'DSR' | 'DSR_DOM' }[];
        totalWorking: number;
      }
    >();

    daysMeta.forEach((dMeta, idx) => {
      const op = operatingDays[dMeta.weekday];
      const isSundayBlocked = dMeta.weekday === 0 && establishment && !establishment.allowSundayWork;
      const isClosedByConfig = (op && !op.isOpen) || Boolean(isSundayBlocked);

      const shiftGroupMap = new Map<
        string,
        {
          shiftId: string;
          shiftName: string;
          startTime: string;
          endTime: string;
          sectorColor: SectorColor;
          employees: { name: string; sectorName: string; roleName: string }[];
        }
      >();
      const restingEmployees: { name: string; sectorName: string; type: 'DSR' | 'DSR_DOM' }[] = [];
      let totalWorking = 0;
      let closedCount = 0;

      filteredRows.forEach((row) => {
        const cell = decodeDayCell(row.days[idx] || '');
        if (cell.type === 'WORK') {
          totalWorking += 1;
          const sid = cell.shiftId || `${cell.shiftName}-${cell.startTime}`;
          const grp = shiftGroupMap.get(sid) || {
            shiftId: sid,
            shiftName: cell.shiftName || 'Turno',
            startTime: cell.startTime || '08:00',
            endTime: cell.endTime || '17:00',
            sectorColor: cell.sectorColor || 'blue',
            employees: [],
          };
          grp.employees.push({
            name: row.employeeName,
            sectorName: row.sectorName,
            roleName: row.roleName,
          });
          shiftGroupMap.set(sid, grp);
        } else if (cell.type === 'CLOSED') {
          closedCount += 1;
        } else {
          restingEmployees.push({
            name: row.employeeName,
            sectorName: row.sectorName,
            type: cell.type === 'DSR_DOM' ? 'DSR_DOM' : 'DSR',
          });
        }
      });

      const shiftGroups = Array.from(shiftGroupMap.values()).sort((a, b) =>
        a.startTime.localeCompare(b.startTime),
      );

      map.set(dMeta.day, {
        isClosed: isClosedByConfig || (filteredRows.length > 0 && closedCount === filteredRows.length),
        shiftGroups,
        restingEmployees,
        totalWorking,
      });
    });

    return map;
  }, [daysMeta, operatingDays, establishment, filteredRows]);

  const safeSelectedDay = Math.min(Math.max(1, selectedDay), daysMeta.length || 1);
  const selectedDayMeta = daysMeta[safeSelectedDay - 1] || daysMeta[0];
  const selectedDayData = dayDataMap.get(safeSelectedDay);
  const selectedDayNeeds = filteredNeedsByDay.get(safeSelectedDay) || [];

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Relatório (Visível na tela e na impressão) */}
      <section className="print-full bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Relatório de Escala em Calendário</span>
              <span aria-hidden="true">·</span>
              <span>{schedule.status === 'finalized' ? 'Escala finalizada' : 'Rascunho'}</span>
              {activeSectorName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700">Setor: {activeSectorName}</span>
                </>
              )}
            </div>
            <h3 className="text-lg font-semibold text-slate-900">
              {schedule.title} — {establishment?.name || 'Estabelecimento'}
            </h3>
            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 font-mono tabular-nums">
              <span>{REGIME_META[schedule.regimeApplied].shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{filteredRows.length} colaboradores fixos</span>
              <span aria-hidden="true">·</span>
              <span>
                {filteredStats.totalDiarias === 0
                  ? 'Efetivo suficiente (0 diárias avulsas)'
                  : `${filteredStats.totalDiarias} diária(s) sugerida(s) em ${filteredStats.daysWithNeed} dia(s)`}
              </span>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrar relatório por setor"
              value={sectorFilter}
              onChange={(e) => onSectorFilterChange(e.target.value)}
              className="px-3 min-h-[40px] text-xs font-medium border border-slate-300 rounded-lg bg-white"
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
              onClick={() => setShowNamesInCalendar((v) => !v)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5" />
              {showNamesInCalendar ? 'Ocultar nomes' : 'Mostrar nomes'}
            </button>

            {filteredNeeds.length > 0 && (
              <button
                type="button"
                onClick={() => exportDiaristasToCsv(schedule.monthKey, schedule.title, filteredNeeds)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-medium text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Diaristas CSV
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir Relatório / PDF
            </button>
          </div>
        </div>

        {/* Grade de Calendário Mensal Completa (Desktop e Impressão/PDF) */}
        <div className="hidden md:block print:block overflow-x-auto">
          <div className="min-w-[920px]">
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
              {WEEKDAY_NAMES_SHORT.map((wd, idx) => (
                <div
                  key={wd}
                  className={`py-2.5 px-3 text-xs font-semibold border-r last:border-r-0 border-slate-200 ${
                    idx === 0 ? 'text-slate-900 bg-slate-100/70' : 'text-slate-600'
                  }`}
                >
                  {WEEKDAY_NAMES_FULL[idx]}
                </div>
              ))}
            </div>

            <div className="divide-y divide-slate-200">
              {calendarWeeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-cols-7 divide-x divide-slate-200">
                  {week.map((dayMeta, dIdx) => {
                    if (!dayMeta) {
                      return (
                        <div
                          key={`empty-${wIdx}-${dIdx}`}
                          className="min-h-[128px] bg-slate-50/50 p-2"
                        />
                      );
                    }

                    const dData = dayDataMap.get(dayMeta.day);
                    const dayNeeds = filteredNeedsByDay.get(dayMeta.day) || [];
                    const dayDiaristasTotal = dayNeeds.reduce(
                      (acc, item) => acc + item.diaristasNeeded,
                      0,
                    );
                    const holiday = getBrazilianHolidayName(dayMeta.dateStr);
                    const isSunday = dayMeta.weekday === 0;
                    const isSelected = safeSelectedDay === dayMeta.day;

                    return (
                      <div
                        key={dayMeta.day}
                        onClick={() => setSelectedDay(dayMeta.day)}
                        className={`min-h-[136px] p-2 flex flex-col justify-between gap-1.5 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/30 ring-1 ring-inset ring-blue-400'
                            : isSunday
                              ? 'bg-slate-50/60 hover:bg-slate-50'
                              : 'bg-white hover:bg-slate-50/50'
                        }`}
                      >
                        <div className="space-y-1.5">
                          {/* Cabeçalho do dia */}
                          <div className="flex items-start justify-between gap-1">
                            <div className="min-w-0">
                              <span
                                className={`text-xs font-semibold font-mono tabular-nums ${
                                  isSunday ? 'text-slate-900' : 'text-slate-700'
                                }`}
                              >
                                {String(dayMeta.day).padStart(2, '0')}
                              </span>
                              {holiday && (
                                <span
                                  className="ml-1 text-[10px] text-blue-700 font-medium truncate"
                                  title={holiday}
                                >
                                  · {holiday}
                                </span>
                              )}
                            </div>

                            {dayDiaristasTotal > 0 && (
                              <span className="text-[10px] font-semibold font-mono tabular-nums text-amber-800 whitespace-nowrap shrink-0">
                                +{dayDiaristasTotal} diar.
                              </span>
                            )}
                          </div>

                          {/* Conteúdo do dia */}
                          {dData?.isClosed ? (
                            <div className="text-[11px] text-slate-400 py-2">
                              Estabelecimento fechado
                            </div>
                          ) : (
                            <div className="space-y-1">
                              {dData?.shiftGroups.map((grp) => (
                                <div
                                  key={grp.shiftId}
                                  className={`px-1.5 py-1 rounded border text-[10px] leading-snug ${
                                    SHIFT_BORDER_COLORS[grp.sectorColor]
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 font-semibold">
                                    <span className="truncate">{grp.shiftName}</span>
                                    <span className="font-mono tabular-nums shrink-0 opacity-80">
                                      {grp.startTime}
                                    </span>
                                  </div>
                                  {showNamesInCalendar ? (
                                    <div className="mt-0.5 text-[10px] opacity-90 space-y-0.5">
                                      {grp.employees.map((e, i) => (
                                        <div key={i} className="truncate">
                                          {e.name.split(' ').slice(0, 2).join(' ')}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="mt-0.5 text-[10px] font-mono tabular-nums opacity-85">
                                      {grp.employees.length} escalado(s)
                                    </div>
                                  )}
                                </div>
                              ))}

                              {/* Alertas de diaristas dentro do dia */}
                              {dayNeeds.map((need, idx) => (
                                <div
                                  key={`${need.shiftId}-${idx}`}
                                  className="px-1.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-950 text-[10px] leading-snug"
                                >
                                  <div className="font-semibold font-mono tabular-nums">
                                    +{need.diaristasNeeded} diarista(s) · {need.shiftName}
                                  </div>
                                  <div className="truncate opacity-85">
                                    {need.roleName} ({need.startTime}–{need.endTime})
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Rodapé discreto de folgas */}
                        {!dData?.isClosed && dData && (
                          <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono tabular-nums">
                            <span>{dData.totalWorking} trab.</span>
                            <span>{dData.restingEmployees.length} folga</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Mini-Calendário Interativo + Agenda do Dia para Celular */}
        <div className="md:hidden print:hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center">
            {WEEKDAY_NAMES_SHORT.map((wd, idx) => (
              <div
                key={wd}
                className={`py-2 text-[11px] font-semibold ${
                  idx === 0 ? 'text-slate-900' : 'text-slate-500'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="divide-y divide-slate-100 border-b border-slate-200">
            {calendarWeeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-cols-7 divide-x divide-slate-100">
                {week.map((dayMeta, dIdx) => {
                  if (!dayMeta) {
                    return <div key={`m-empty-${wIdx}-${dIdx}`} className="min-h-[50px] bg-slate-50/50" />;
                  }
                  const dData = dayDataMap.get(dayMeta.day);
                  const dayNeeds = filteredNeedsByDay.get(dayMeta.day) || [];
                  const dayDiaristas = dayNeeds.reduce((acc, n) => acc + n.diaristasNeeded, 0);
                  const active = safeSelectedDay === dayMeta.day;
                  return (
                    <button
                      key={dayMeta.day}
                      type="button"
                      onClick={() => setSelectedDay(dayMeta.day)}
                      className={`min-h-[52px] p-1 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                        active
                          ? 'bg-slate-900 text-white'
                          : dData?.isClosed
                            ? 'bg-slate-50 text-slate-400'
                            : 'bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-xs font-semibold font-mono tabular-nums leading-none">
                        {String(dayMeta.day).padStart(2, '0')}
                      </span>
                      {!dData?.isClosed && (
                        <span
                          className={`text-[9px] font-mono tabular-nums leading-none ${
                            dayDiaristas > 0
                              ? active
                                ? 'text-amber-300 font-semibold'
                                : 'text-amber-700 font-semibold'
                              : active
                                ? 'text-slate-300'
                                : 'text-slate-400'
                          }`}
                        >
                          {dayDiaristas > 0 ? `+${dayDiaristas}d` : `${dData?.totalWorking || 0}p`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Detalhe do dia selecionado no celular */}
          {selectedDayMeta && selectedDayData && (
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={safeSelectedDay <= 1}
                  onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-slate-200 rounded-lg disabled:opacity-30"
                  aria-label="Dia anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="text-center min-w-0">
                  <div className="text-sm font-semibold text-slate-900">
                    Dia {String(selectedDayMeta.day).padStart(2, '0')} ·{' '}
                    {WEEKDAY_NAMES_FULL[selectedDayMeta.weekday]}
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {getBrazilianHolidayName(selectedDayMeta.dateStr) ||
                      (selectedDayData.isClosed
                        ? 'Estabelecimento fechado'
                        : `${selectedDayData.totalWorking} escalados · ${selectedDayData.restingEmployees.length} folga`)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={safeSelectedDay >= daysMeta.length}
                  onClick={() => setSelectedDay((d) => Math.min(daysMeta.length, d + 1))}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-slate-200 rounded-lg disabled:opacity-30"
                  aria-label="Próximo dia"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {selectedDayNeeds.length > 0 && (
                <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
                    <UserPlus className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>Sugestão de diaristas para este dia</span>
                  </div>
                  <div className="space-y-1.5">
                    {selectedDayNeeds.map((need, i) => (
                      <div key={i} className="text-xs text-amber-900">
                        <span className="font-semibold font-mono tabular-nums">
                          +{need.diaristasNeeded} diarista(s)
                        </span>{' '}
                        em {need.shiftName} ({need.startTime}–{need.endTime}) · {need.sectorName} ({need.roleName})
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!selectedDayData.isClosed && (
                <div className="space-y-2.5">
                  {selectedDayData.shiftGroups.map((grp) => (
                    <div
                      key={grp.shiftId}
                      className={`p-3 rounded-lg border ${SHIFT_BORDER_COLORS[grp.sectorColor]}`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span>{grp.shiftName}</span>
                        <span className="font-mono tabular-nums">
                          {grp.startTime}–{grp.endTime}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs space-y-0.5 opacity-90">
                        {grp.employees.map((e, idx) => (
                          <div key={idx}>
                            {e.name} · <span className="opacity-75">{e.roleName}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {selectedDayData.restingEmployees.length > 0 && (
                    <div className="text-xs text-slate-500 pt-1">
                      <span className="font-medium text-slate-700">Em folga: </span>
                      {selectedDayData.restingEmployees.map((r) => r.name.split(' ')[0]).join(', ')}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Diagnóstico de Efetivo e Sugestão de Contratação de Diaristas */}
      <section className="print-full bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {filteredStats.totalDiarias === 0 ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            ) : (
              <UserPlus className="w-5 h-5 text-amber-700 shrink-0" />
            )}
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Sugestão de Contratação de Diaristas e Reforço de Equipe
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Análise automática dos turnos que ficaram abaixo do mínimo necessário mesmo após respeitar folgas 5x2, 11h interjornada e Art. 386 CLT.
              </p>
            </div>
          </div>

          {filteredStats.totalDiarias > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-700">
              <span>
                Total: <strong className="text-amber-800">{filteredStats.totalDiarias} diárias</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>{filteredStats.daysWithNeed} dias descobertos</span>
              <span aria-hidden="true">·</span>
              <span>Pico: {filteredStats.peakDailyDiaristas} no mesmo dia</span>
            </div>
          )}
        </div>

        {filteredStats.totalDiarias === 0 ? (
          <div className="p-6 sm:p-8 text-center space-y-1.5">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Equipe fixa suficiente para toda a demanda do mês
            </div>
            <p className="text-xs text-slate-500 max-w-xl mx-auto">
              Não foi identificada necessidade de contratação de diaristas no período selecionado. Todos os turnos e setores contam com cobertura integral da equipe registrada.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {/* Resumo por Setor / Função / Turno */}
            <div className="p-4 sm:p-6 space-y-4">
              <h4 className="text-sm font-semibold text-slate-900">
                Resumo de Contratação Recomendada por Setor e Turno
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {filteredGroupSummaries.map((grp) => {
                  const recMeta = RECOMMENDATION_LABELS[grp.recommendationType];
                  return (
                    <div
                      key={grp.key}
                      className="p-4 rounded-lg border border-slate-200 bg-slate-50/40 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {grp.sectorName} · {grp.roleName}
                          </div>
                          <div className="text-xs text-slate-500 font-mono tabular-nums">
                            {grp.shiftName} ({grp.startTime}–{grp.endTime})
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div className="text-sm font-semibold text-amber-800">
                            {grp.totalDiarias} diária(s)
                          </div>
                          <div className="text-[11px] text-slate-500">
                            até {grp.maxPerDay}/dia
                          </div>
                        </div>
                      </div>

                      <div className={`text-xs font-semibold ${recMeta.textClass}`}>
                        {recMeta.title}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {grp.recommendationText}
                      </p>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        Dias descobertos: {grp.daysList.map((d) => String(d).padStart(2, '0')).join(', ')}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Orientação trabalhista para diárias:</strong> para evitar risco de vínculo empregatício informal, evite acionar o mesmo prestador autônomo com habitualidade (acima de 2 dias por semana) ou formalize a cobertura extra via{' '}
                  <strong>Contrato de Trabalho Intermitente (Art. 443 §3º da CLT)</strong> com registro no eSocial e convocação prévia de 3 dias corridos.
                </span>
              </div>
            </div>

            {/* Cronograma dia a dia de diaristas */}
            <div>
              <div className="px-4 sm:px-6 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  Datas Exatas para Acionamento de Diaristas ({filteredNeeds.length} ocorrências)
                </h4>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {shifts.length} turnos monitorados
                </span>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden print:hidden divide-y divide-slate-100">
                {filteredNeeds.map((n, idx) => (
                  <div key={`${n.day}-${n.shiftId}-${idx}`} className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                        Dia {String(n.day).padStart(2, '0')} ({WEEKDAY_NAMES_SHORT[n.weekday]})
                        {n.holidayName ? ` · ${n.holidayName}` : ''}
                      </div>
                      <span className="text-xs font-semibold font-mono tabular-nums text-amber-800 shrink-0">
                        +{n.diaristasNeeded} diarista(s)
                      </span>
                    </div>
                    <div className="text-xs text-slate-700">
                      {n.sectorName} · {n.roleName} · {n.shiftName} ({n.startTime}–{n.endTime})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Fixos escalados: {n.assigned}/{n.required} · {n.reason}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Print Table */}
              <div className="hidden md:block print:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                      <th className="py-2.5 px-6">Data</th>
                      <th className="py-2.5 px-4">Setor / Função</th>
                      <th className="py-2.5 px-4">Turno e Horário</th>
                      <th className="py-2.5 px-4 text-right">Fixos / Nec.</th>
                      <th className="py-2.5 px-4 text-right">Diaristas</th>
                      <th className="py-2.5 px-6">Motivo Identificado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredNeeds.map((n, idx) => (
                      <tr key={`${n.day}-${n.shiftId}-${idx}`} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-6 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {String(n.day).padStart(2, '0')}/{schedule.monthKey.slice(5)} (
                          {WEEKDAY_NAMES_SHORT[n.weekday]})
                          {n.holidayName ? ` · ${n.holidayName}` : ''}
                        </td>
                        <td className="py-2.5 px-4 text-slate-800">
                          {n.sectorName} · <span className="text-slate-500">{n.roleName}</span>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {n.shiftName} ({n.startTime}–{n.endTime})
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {n.assigned}/{n.required}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-amber-800">
                          +{n.diaristasNeeded}
                        </td>
                        <td className="py-2.5 px-6 text-slate-600">{n.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
