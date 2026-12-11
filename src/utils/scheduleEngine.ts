import {
  DiaristaGroupSummary,
  DiaristaNeed,
  DiaristaPlanSummary,
  Employee,
  Establishment,
  LaborRegime,
  OperatingDay,
  ParsedDayCell,
  Role,
  ScheduleRow,
  Sector,
  SectorColor,
  Shift,
  ShiftCoverageSlot,
} from '../types';

export const WEEKDAY_NAMES_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEKDAY_NAMES_FULL = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const REGIME_META: Record<
  LaborRegime,
  {
    label: string;
    shortLabel: string;
    weeklyHours: number;
    weeklyMinutes: number;
    divisor: number;
    requiredRestPerWeek: number;
    maxConsecutiveDays: number;
    dailyRecommendedMinutes: number;
    description: string;
  }
> = {
  ec141_42h: {
    label: 'EC 141/2026 — Fase 1 (5x2 · 42h semanais)',
    shortLabel: 'EC 141 Fase 1 · 42h/sem',
    weeklyHours: 42,
    weeklyMinutes: 2520,
    divisor: 210,
    requiredRestPerWeek: 2,
    maxConsecutiveDays: 5,
    dailyRecommendedMinutes: 504, // 8h24
    description:
      'Vigente de 16/12/2026 a 15/12/2027. Garante 2 folgas semanais, divisor 210 e até 8h24/dia sem adicional de hora extra sobre os 24 min (decisão STF).',
  },
  ec141_40h: {
    label: 'EC 141/2026 — Fase 2 (5x2 · 40h semanais)',
    shortLabel: 'EC 141 Fase 2 · 40h/sem',
    weeklyHours: 40,
    weeklyMinutes: 2400,
    divisor: 200,
    requiredRestPerWeek: 2,
    maxConsecutiveDays: 5,
    dailyRecommendedMinutes: 480, // 8h00
    description:
      'Regra definitiva a partir de 16/12/2027 (ou antecipada por acordo). 2 folgas semanais, jornada padrão de 8h/dia e divisor 200.',
  },
  clt_44h_acordo: {
    label: 'Acordo Coletivo Excepcional (6x1 · 44h semanais)',
    shortLabel: 'Acordo Coletivo · 44h/sem',
    weeklyHours: 44,
    weeklyMinutes: 2640,
    divisor: 220,
    requiredRestPerWeek: 1,
    maxConsecutiveDays: 6,
    dailyRecommendedMinutes: 440,
    description:
      'Aplicável apenas mediante convenção ou acordo coletivo específico com compensação de folgas, respeitando limite máximo de 6 dias seguidos (OJ 410 TST).',
  },
};

export function suggestRegimeForMonth(monthKey: string): LaborRegime {
  if (monthKey >= '2027-12') return 'ec141_40h';
  if (monthKey >= '2026-12') return 'ec141_42h';
  return 'ec141_42h';
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToHoursLabel(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h${String(m).padStart(2, '0')}`;
}

export function computeShiftNetMinutes(startTime: string, endTime: string, breakMinutes: number): number {
  let start = timeToMinutes(startTime);
  let end = timeToMinutes(endTime);
  if (end <= start) end += 24 * 60; // turno noturno cruza meia-noite
  return Math.max(0, end - start - breakMinutes);
}

export function parseOperatingDays(raw: string[]): OperatingDay[] {
  const result: OperatingDay[] = [];
  for (let i = 0; i < 7; i++) {
    const line = raw[i] || (i === 0 ? 'closed|00:00|00:00' : 'open|08:00|20:00');
    const [status, openTime = '08:00', closeTime = '20:00'] = line.split('|');
    result.push({
      weekday: i,
      isOpen: status === 'open',
      openTime,
      closeTime,
    });
  }
  return result;
}

export function serializeOperatingDays(days: OperatingDay[]): string[] {
  return days.map((d) =>
    d.isOpen ? `open|${d.openTime}|${d.closeTime}` : `closed|00:00|00:00`,
  );
}

export function encodeDayCell(cell: ParsedDayCell): string {
  if (cell.type === 'WORK' && cell.shiftId) {
    const safeName = (cell.shiftName || 'Turno').replace(/\|/g, '/').slice(0, 40);
    return `W|${cell.shiftId}|${safeName}|${cell.startTime || '08:00'}|${cell.endTime || '17:24'}|${cell.breakMinutes ?? 60}|${cell.sectorColor || 'blue'}`;
  }
  if (cell.type === 'DSR_DOM') return 'DSR_DOM|Dom';
  if (cell.type === 'CLOSED') return 'CLOSED|Fechado';
  return 'DSR|Folga';
}

export function decodeDayCell(raw: string): ParsedDayCell {
  if (!raw) return { type: 'DSR' };
  const parts = raw.split('|');
  if (parts[0] === 'W') {
    return {
      type: 'WORK',
      shiftId: parts[1] || '',
      shiftName: parts[2] || 'Turno',
      startTime: parts[3] || '08:00',
      endTime: parts[4] || '17:24',
      breakMinutes: Number(parts[5] || 60),
      sectorColor: (parts[6] as SectorColor) || 'blue',
    };
  }
  if (parts[0] === 'DSR_DOM') return { type: 'DSR_DOM' };
  if (parts[0] === 'CLOSED') return { type: 'CLOSED' };
  return { type: 'DSR' };
}

export function getDaysInMonth(monthKey: string): { day: number; weekday: number; dateStr: string }[] {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const totalDays = new Date(year, month, 0).getDate();
  const days: { day: number; weekday: number; dateStr: string }[] = [];
  for (let d = 1; d <= totalDays; d++) {
    const dt = new Date(year, month - 1, d);
    days.push({
      day: d,
      weekday: dt.getDay(),
      dateStr: `${yearStr}-${monthStr}-${String(d).padStart(2, '0')}`,
    });
  }
  return days;
}

export function formatMonthTitle(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const idx = Number(monthStr) - 1;
  return `${MONTH_NAMES_PT[idx] || monthStr} de ${yearStr}`;
}

export function getBrazilianHolidayName(dateStr: string): string | null {
  const mmdd = dateStr.slice(5);
  const fixed: Record<string, string> = {
    '01-01': 'Confraternização Universal',
    '04-21': 'Tiradentes',
    '05-01': 'Dia do Trabalho',
    '09-07': 'Independência do Brasil',
    '10-12': 'Nossa Sra. Aparecida',
    '11-02': 'Finados',
    '11-15': 'Proclamação da República',
    '11-20': 'Dia da Consciência Negra',
    '12-25': 'Natal',
  };
  if (fixed[mmdd]) return fixed[mmdd];

  // Feriados móveis principais 2025-2028
  const movable: Record<string, string> = {
    '2025-03-04': 'Carnaval',
    '2025-04-18': 'Sexta-feira Santa',
    '2025-06-19': 'Corpus Christi',
    '2026-02-17': 'Carnaval',
    '2026-04-03': 'Sexta-feira Santa',
    '2026-06-04': 'Corpus Christi',
    '2027-02-09': 'Carnaval',
    '2027-03-26': 'Sexta-feira Santa',
    '2027-05-27': 'Corpus Christi',
    '2028-02-29': 'Carnaval',
    '2028-04-14': 'Sexta-feira Santa',
    '2028-06-15': 'Corpus Christi',
  };
  return movable[dateStr] || null;
}

interface EmployeeTracker {
  employee: Employee;
  role: Role | undefined;
  sector: Sector | undefined;
  assignedCells: ParsedDayCell[];
  workDaysInWeek: Map<number, number>; // weekIndex -> count
  workMinutesInWeek: Map<number, number>; // weekIndex -> minutes
  consecutiveWorkDays: number;
  lastShiftEndAbs: number | null; // minutes since day 1 00:00
  workedPrevSunday: boolean;
  totalMinutes: number;
  totalWorkDays: number;
  sundaysWorked: number;
}

export interface GeneratedScheduleResult {
  rows: Omit<ScheduleRow, 'id' | 'ownerId' | 'scheduleId' | 'createdAt' | 'updatedAt'>[];
  coverageSlots: ShiftCoverageSlot[];
  coveragePercent: number;
  alertsCount: number;
  regimeApplied: LaborRegime;
  weeklyHoursTarget: number;
  divisor: number;
}

function getWeekIndex(dayIndex0: number, firstWeekday: number): number {
  // Semana calendário iniciando no Domingo (0) ou Segunda (1). Usamos Segunda..Domingo para DSR semanal CLT.
  // Ajuste para segunda = 0 .. domingo = 6:
  const mondayBasedFirst = (firstWeekday + 6) % 7;
  return Math.floor((dayIndex0 + mondayBasedFirst) / 7);
}

export function validateAndComputeRow(
  employee: Employee,
  rawDays: string[],
  monthKey: string,
  regime: LaborRegime,
): {
  totalWorkMinutes: number;
  totalRestDays: number;
  sundaysWorked: number;
  sundaysOff: number;
  complianceWarnings: string[];
} {
  const daysMeta = getDaysInMonth(monthKey);
  const firstWeekday = daysMeta[0]?.weekday ?? 1;
  const meta = REGIME_META[regime];

  let totalWorkMinutes = 0;
  let totalRestDays = 0;
  let sundaysWorked = 0;
  let sundaysOff = 0;
  const warnings: string[] = [];

  let consecutiveWork = 0;
  let maxConsecutiveObserved = 0;
  let prevShiftEndAbs: number | null = null;
  let prevSundayWorked = false;
  let interjornadaViolated = false;
  let art386Violated = false;

  const weekWorkDays = new Map<number, number>();
  const weekTotalDays = new Map<number, number>();
  const weekWorkMinutes = new Map<number, number>();

  daysMeta.forEach((dInfo, idx) => {
    const cell = decodeDayCell(rawDays[idx] || 'DSR|Folga');
    const wkIdx = getWeekIndex(idx, firstWeekday);
    weekTotalDays.set(wkIdx, (weekTotalDays.get(wkIdx) || 0) + 1);

    if (cell.type === 'WORK' && cell.startTime && cell.endTime) {
      const net = computeShiftNetMinutes(cell.startTime, cell.endTime, cell.breakMinutes ?? 60);
      totalWorkMinutes += net;
      weekWorkDays.set(wkIdx, (weekWorkDays.get(wkIdx) || 0) + 1);
      weekWorkMinutes.set(wkIdx, (weekWorkMinutes.get(wkIdx) || 0) + net);

      consecutiveWork += 1;
      if (consecutiveWork > maxConsecutiveObserved) maxConsecutiveObserved = consecutiveWork;

      const startAbs = idx * 1440 + timeToMinutes(cell.startTime);
      let endMin = timeToMinutes(cell.endTime);
      if (endMin <= timeToMinutes(cell.startTime)) endMin += 1440;
      const endAbs = idx * 1440 + endMin;

      if (prevShiftEndAbs !== null && startAbs - prevShiftEndAbs < 660) {
        interjornadaViolated = true;
      }
      prevShiftEndAbs = endAbs;

      if (dInfo.weekday === 0) {
        sundaysWorked += 1;
        if (employee.gender === 'F' && prevSundayWorked) {
          art386Violated = true;
        }
        prevSundayWorked = true;
      }
    } else {
      totalRestDays += 1;
      consecutiveWork = 0;
      prevShiftEndAbs = null;
      if (dInfo.weekday === 0) {
        sundaysOff += 1;
        prevSundayWorked = false;
      }
    }
  });

  if (interjornadaViolated) {
    warnings.push('Intervalo interjornada inferior a 11h entre turnos consecutivos (Art. 66 CLT).');
  }
  if (art386Violated) {
    warnings.push('Dois domingos consecutivos trabalhados por colaboradora (Art. 386 CLT).');
  }
  const maxAllowedConsecutive =
    employee.contractRegime === '6x1_acordo' ? 6 : employee.contractRegime === '12x36' ? 1 : 5;
  if (maxConsecutiveObserved > 6) {
    warnings.push(`Sequência de ${maxConsecutiveObserved} dias seguidos sem folga (viola OJ 410 TST).`);
  } else if (maxConsecutiveObserved > maxAllowedConsecutive && employee.contractRegime === '5x2') {
    warnings.push(`Sequência de ${maxConsecutiveObserved} dias seguidos em escala 5x2 (atenção ao DSR semanal).`);
  }

  // Checar semanas completas (7 dias) para garantir 2 DSRs na escala 5x2 (ou 1 na 6x1)
  const requiredRest = employee.contractRegime === '6x1_acordo' ? 1 : meta.requiredRestPerWeek;
  let weekViolation = false;
  let hourOverload = false;
  const maxWeeklyMinutes = Math.min(employee.weeklyHoursLimit * 60, meta.weeklyMinutes);

  weekTotalDays.forEach((daysInWk, wkIdx) => {
    const worked = weekWorkDays.get(wkIdx) || 0;
    const mins = weekWorkMinutes.get(wkIdx) || 0;
    if (daysInWk === 7 && daysInWk - worked < requiredRest) {
      weekViolation = true;
    }
    if (mins > maxWeeklyMinutes + 30) {
      hourOverload = true;
    }
  });

  if (weekViolation) {
    warnings.push(
      employee.contractRegime === '5x2'
        ? 'Semana completa com menos de 2 folgas semanais exigidas pela EC 141/2026.'
        : 'Semana completa sem folga semanal remunerada mínima.',
    );
  }
  if (hourOverload) {
    warnings.push(`Carga semanal acima do limite de ${Math.round(maxWeeklyMinutes / 60)}h (gera hora extra).`);
  }

  return {
    totalWorkMinutes,
    totalRestDays,
    sundaysWorked,
    sundaysOff,
    complianceWarnings: warnings.slice(0, 20).map((w) => w.slice(0, 220)),
  };
}

export function generateMonthlySchedule(params: {
  monthKey: string;
  establishment: Establishment;
  sectors: Sector[];
  roles: Role[];
  shifts: Shift[];
  employees: Employee[];
  regimeOverride?: LaborRegime;
}): GeneratedScheduleResult {
  const { monthKey, establishment, sectors, roles, shifts, employees, regimeOverride } = params;
  const regime = regimeOverride || establishment.regime;
  const regimeMeta = REGIME_META[regime];
  const daysMeta = getDaysInMonth(monthKey);
  const firstWeekday = daysMeta[0]?.weekday ?? 1;
  const operatingDays = parseOperatingDays(establishment.operatingDays);

  const sectorMap = new Map(sectors.map((s) => [s.id, s]));
  const roleMap = new Map(roles.map((r) => [r.id, r]));

  const activeEmployees = employees.filter((e) => e.active);
  const trackers: EmployeeTracker[] = activeEmployees.map((emp) => ({
    employee: emp,
    role: roleMap.get(emp.roleId),
    sector: sectorMap.get(emp.sectorId),
    assignedCells: daysMeta.map((d) => {
      const op = operatingDays[d.weekday];
      if (!op?.isOpen) return { type: 'CLOSED' };
      return d.weekday === 0 ? { type: 'DSR_DOM' } : { type: 'DSR' };
    }),
    workDaysInWeek: new Map(),
    workMinutesInWeek: new Map(),
    consecutiveWorkDays: 0,
    lastShiftEndAbs: null,
    workedPrevSunday: false,
    totalMinutes: 0,
    totalWorkDays: 0,
    sundaysWorked: 0,
  }));

  const coverageSlots: ShiftCoverageSlot[] = [];
  let totalRequiredSlots = 0;
  let totalAssignedSlots = 0;

  // Ordenar turnos: turnos mais restritivos (com roleId específico e mais cedo) primeiro
  const sortedShifts = [...shifts].sort((a, b) => {
    if (a.roleId && !b.roleId) return -1;
    if (!a.roleId && b.roleId) return 1;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });

  daysMeta.forEach((dInfo, dayIdx) => {
    const op = operatingDays[dInfo.weekday];
    const isSunday = dInfo.weekday === 0;
    const isSaturday = dInfo.weekday === 6;
    const weekIdx = getWeekIndex(dayIdx, firstWeekday);

    // Se o estabelecimento está fechado nesse dia ou domingos bloqueados
    if (!op?.isOpen || (isSunday && !establishment.allowSundayWork)) {
      trackers.forEach((t) => {
        t.consecutiveWorkDays = 0;
        t.lastShiftEndAbs = null;
        if (isSunday) t.workedPrevSunday = false;
      });
      return;
    }

    const assignedToday = new Set<string>();

    sortedShifts.forEach((shift) => {
      const reqCount = isSunday
        ? shift.sundayCount
        : isSaturday
          ? shift.saturdayCount
          : shift.weekdayCount;

      if (reqCount <= 0) return;

      const sector = sectorMap.get(shift.sectorId);
      const role = shift.roleId ? roleMap.get(shift.roleId) : undefined;
      const shiftNetMinutes = computeShiftNetMinutes(
        shift.startTime,
        shift.endTime,
        shift.breakMinutes,
      );
      const shiftStartAbs = dayIdx * 1440 + timeToMinutes(shift.startTime);
      let shiftEndMin = timeToMinutes(shift.endTime);
      if (shiftEndMin <= timeToMinutes(shift.startTime)) shiftEndMin += 1440;
      const shiftEndAbs = dayIdx * 1440 + shiftEndMin;

      let assignedForShift = 0;

      for (let slot = 0; slot < reqCount; slot++) {
        // Filtrar candidatos elegíveis conforme a legislação
        const candidates = trackers.filter((t) => {
          const emp = t.employee;
          if (assignedToday.has(emp.id)) return false;
          if (emp.sectorId !== shift.sectorId) return false;
          if (shift.roleId && emp.roleId !== shift.roleId) return false;
          if (emp.unavailableWeekdays.includes(String(dInfo.weekday))) return false;

          // Regra 11h interjornada (Art. 66 CLT)
          if (t.lastShiftEndAbs !== null && shiftStartAbs - t.lastShiftEndAbs < 660) {
            return false;
          }

          // Regra Art. 386 CLT (mulher não trabalha 2 domingos seguidos)
          if (isSunday && emp.gender === 'F' && t.workedPrevSunday) {
            return false;
          }

          // Regra 12x36
          if (emp.contractRegime === '12x36' && t.consecutiveWorkDays >= 1) {
            return false;
          }

          // Máximo de dias seguidos conforme regime
          const maxConsec =
            emp.contractRegime === '6x1_acordo' || regime === 'clt_44h_acordo' ? 6 : 5;
          if (t.consecutiveWorkDays >= maxConsec) {
            return false;
          }

          // Limite semanal de dias trabalhados (garantir 2 folgas na 5x2 e 1 folga na 6x1)
          const workedWeek = t.workDaysInWeek.get(weekIdx) || 0;
          const maxDaysWeek =
            emp.contractRegime === '6x1_acordo' || regime === 'clt_44h_acordo' ? 6 : 5;
          if (workedWeek >= maxDaysWeek) {
            return false;
          }

          // Limite semanal de horas (com tolerância de 30 min para arredondamento de turno)
          const minutesWeek = t.workMinutesInWeek.get(weekIdx) || 0;
          const maxMinutesWeek = Math.min(emp.weeklyHoursLimit * 60, regimeMeta.weeklyMinutes);
          if (minutesWeek + shiftNetMinutes > maxMinutesWeek + 60) {
            return false;
          }

          return true;
        });

        if (candidates.length === 0) {
          continue;
        }

        // Pontuar candidatos para equilibrar carga, preferências e rodízio de domingos
        candidates.sort((a, b) => {
          let scoreA = 0;
          let scoreB = 0;

          // Preferência de turno
          if (a.employee.preferredShiftId === shift.id) scoreA += 35;
          if (b.employee.preferredShiftId === shift.id) scoreB += 35;

          // Equidade de horas no mês (quem trabalhou menos tem prioridade)
          scoreA -= a.totalMinutes / 60;
          scoreB -= b.totalMinutes / 60;

          // Rodízio justo de domingos
          if (isSunday) {
            scoreA -= a.sundaysWorked * 50;
            scoreB -= b.sundaysWorked * 50;
            if (a.workedPrevSunday) scoreA -= 30;
            if (b.workedPrevSunday) scoreB -= 30;
          }

          // Folgas consecutivas: se prefere folgas juntas, manter quem já estava trabalhando ontem
          // e deixar descansar junto quem já descansou ontem
          if (establishment.preferConsecutiveRest) {
            if (a.consecutiveWorkDays > 0 && a.consecutiveWorkDays < 5) scoreA += 12;
            if (b.consecutiveWorkDays > 0 && b.consecutiveWorkDays < 5) scoreB += 12;
          }

          return scoreB - scoreA;
        });

        const chosen = candidates[0];
        assignedToday.add(chosen.employee.id);
        assignedForShift += 1;

        chosen.assignedCells[dayIdx] = {
          type: 'WORK',
          shiftId: shift.id,
          shiftName: shift.name,
          startTime: shift.startTime,
          endTime: shift.endTime,
          breakMinutes: shift.breakMinutes,
          sectorColor: sector?.color || 'blue',
        };
        chosen.workDaysInWeek.set(weekIdx, (chosen.workDaysInWeek.get(weekIdx) || 0) + 1);
        chosen.workMinutesInWeek.set(
          weekIdx,
          (chosen.workMinutesInWeek.get(weekIdx) || 0) + shiftNetMinutes,
        );
        chosen.consecutiveWorkDays += 1;
        chosen.lastShiftEndAbs = shiftEndAbs;
        chosen.totalMinutes += shiftNetMinutes;
        chosen.totalWorkDays += 1;
        if (isSunday) {
          chosen.sundaysWorked += 1;
          chosen.workedPrevSunday = true;
        }
      }

      totalRequiredSlots += reqCount;
      totalAssignedSlots += assignedForShift;

      coverageSlots.push({
        day: dInfo.day,
        weekday: dInfo.weekday,
        shiftId: shift.id,
        shiftName: shift.name,
        sectorId: shift.sectorId,
        sectorName: sector?.name || 'Setor',
        roleName: role?.name || 'Qualquer função do setor',
        required: reqCount,
        assigned: assignedForShift,
      });
    });

    // Atualizar quem folgou hoje
    trackers.forEach((t) => {
      if (!assignedToday.has(t.employee.id)) {
        t.consecutiveWorkDays = 0;
        t.lastShiftEndAbs = null;
        if (isSunday) t.workedPrevSunday = false;
      }
    });
  });

  let alertsCount = 0;
  const rows = trackers.map((t) => {
    const encodedDays = t.assignedCells.map((c) => encodeDayCell(c));
    const validation = validateAndComputeRow(t.employee, encodedDays, monthKey, regime);
    alertsCount += validation.complianceWarnings.length;
    return {
      employeeId: t.employee.id,
      employeeName: t.employee.name,
      sectorName: t.sector?.name || 'Setor',
      roleName: t.role?.name || 'Função',
      gender: t.employee.gender,
      days: encodedDays,
      totalWorkMinutes: validation.totalWorkMinutes,
      totalRestDays: validation.totalRestDays,
      sundaysWorked: validation.sundaysWorked,
      sundaysOff: validation.sundaysOff,
      complianceWarnings: validation.complianceWarnings,
    };
  });

  const deficits = coverageSlots.filter((s) => s.assigned < s.required).length;
  alertsCount += deficits;

  const coveragePercent =
    totalRequiredSlots > 0 ? Math.round((totalAssignedSlots / totalRequiredSlots) * 100) : 100;

  return {
    rows,
    coverageSlots,
    coveragePercent,
    alertsCount,
    regimeApplied: regime,
    weeklyHoursTarget: regimeMeta.weeklyHours,
    divisor: regimeMeta.divisor,
  };
}

export function computeCoverageFromRows(params: {
  monthKey: string;
  establishment: Establishment;
  sectors: Sector[];
  roles: Role[];
  shifts: Shift[];
  employees: Employee[];
  rows: ScheduleRow[];
}): { coverageSlots: ShiftCoverageSlot[]; coveragePercent: number } {
  const { monthKey, establishment, sectors, roles, shifts, rows } = params;
  const daysMeta = getDaysInMonth(monthKey);
  const operatingDays = parseOperatingDays(establishment.operatingDays);
  const sectorMap = new Map(sectors.map((s) => [s.id, s]));
  const roleMap = new Map(roles.map((r) => [r.id, r]));

  const slots: ShiftCoverageSlot[] = [];
  let totalReq = 0;
  let totalAssigned = 0;

  daysMeta.forEach((dInfo, idx) => {
    const op = operatingDays[dInfo.weekday];
    const isSunday = dInfo.weekday === 0;
    const isSaturday = dInfo.weekday === 6;
    if (!op?.isOpen || (isSunday && !establishment.allowSundayWork)) return;

    shifts.forEach((shift) => {
      const reqCount = isSunday
        ? shift.sundayCount
        : isSaturday
          ? shift.saturdayCount
          : shift.weekdayCount;
      if (reqCount <= 0) return;

      let assigned = 0;
      rows.forEach((r) => {
        const cell = decodeDayCell(r.days[idx] || '');
        if (cell.type === 'WORK' && cell.shiftId === shift.id) {
          assigned += 1;
        }
      });

      totalReq += reqCount;
      totalAssigned += Math.min(assigned, reqCount);

      slots.push({
        day: dInfo.day,
        weekday: dInfo.weekday,
        shiftId: shift.id,
        shiftName: shift.name,
        sectorId: shift.sectorId,
        sectorName: sectorMap.get(shift.sectorId)?.name || 'Setor',
        roleName: shift.roleId ? roleMap.get(shift.roleId)?.name || 'Função' : 'Qualquer função',
        required: reqCount,
        assigned,
      });
    });
  });

  const coveragePercent = totalReq > 0 ? Math.round((totalAssigned / totalReq) * 100) : 100;
  return { coverageSlots: slots, coveragePercent };
}

export function exportScheduleToCsv(monthKey: string, title: string, rows: ScheduleRow[]): void {
  const daysMeta = getDaysInMonth(monthKey);
  const header = [
    'Colaborador',
    'Setor',
    'Função',
    ...daysMeta.map((d) => `${String(d.day).padStart(2, '0')} (${WEEKDAY_NAMES_SHORT[d.weekday]})`),
    'Horas Mês',
    'Folgas',
    'Domingos Folga',
    'Alertas Legais',
  ];

  const lines = [header.join(';')];
  rows.forEach((row) => {
    const dayLabels = daysMeta.map((_, i) => {
      const cell = decodeDayCell(row.days[i] || '');
      if (cell.type === 'WORK') return `${cell.shiftName} (${cell.startTime}-${cell.endTime})`;
      if (cell.type === 'CLOSED') return 'Fechado';
      if (cell.type === 'DSR_DOM') return 'Folga (Dom)';
      return 'Folga (DSR)';
    });
    const cols = [
      row.employeeName,
      row.sectorName,
      row.roleName,
      ...dayLabels,
      minutesToHoursLabel(row.totalWorkMinutes),
      String(row.totalRestDays),
      String(row.sundaysOff),
      row.complianceWarnings.length ? row.complianceWarnings.join(' | ') : 'Conforme',
    ].map((val) => `"${String(val).replace(/"/g, '""')}"`);
    lines.push(cols.join(';'));
  });

  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `escala-${monthKey}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function computeDiaristaPlan(params: {
  monthKey: string;
  sectors: Sector[];
  shifts: Shift[];
  employees: Employee[];
  coverageSlots: ShiftCoverageSlot[];
}): DiaristaPlanSummary {
  const { monthKey, sectors, shifts, employees, coverageSlots } = params;
  const daysMeta = getDaysInMonth(monthKey);
  const dayMetaMap = new Map(daysMeta.map((d) => [d.day, d]));
  const sectorMap = new Map(sectors.map((s) => [s.id, s]));
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));
  const activeEmployees = employees.filter((e) => e.active);

  const allNeeds: DiaristaNeed[] = [];
  const needsByDay = new Map<number, DiaristaNeed[]>();
  const dayTotals = new Map<number, number>();

  for (const slot of coverageSlots) {
    if (slot.assigned >= slot.required) continue;
    const diaristasNeeded = slot.required - slot.assigned;
    const dMeta = dayMetaMap.get(slot.day);
    const shift = shiftMap.get(slot.shiftId);
    const sector = sectorMap.get(slot.sectorId);

    const eligiblePool = activeEmployees.filter((emp) => {
      if (emp.sectorId !== slot.sectorId) return false;
      if (shift?.roleId && emp.roleId !== shift.roleId) return false;
      return true;
    });

    const femaleCount = eligiblePool.filter((e) => e.gender === 'F').length;
    let reason = 'Folgas semanais obrigatórias (5x2) ou intervalo de 11h reduzem a equipe disponível no dia';
    if (eligiblePool.length < slot.required) {
      reason = `Equipe fixa do setor/função (${eligiblePool.length}) é menor que a demanda do turno (${slot.required})`;
    } else if (slot.weekday === 0 && femaleCount > 0) {
      reason = 'Rodízio dominical (Art. 386 CLT) e limite de folgas reduzem o efetivo neste domingo';
    }

    const startTime = shift?.startTime || '08:00';
    const endTime = shift?.endTime || '17:00';
    const breakMinutes = shift?.breakMinutes ?? 60;
    const netLabel = minutesToHoursLabel(computeShiftNetMinutes(startTime, endTime, breakMinutes));
    const dateStr = dMeta?.dateStr || `${monthKey}-${String(slot.day).padStart(2, '0')}`;

    const need: DiaristaNeed = {
      day: slot.day,
      weekday: slot.weekday,
      dateStr,
      holidayName: getBrazilianHolidayName(dateStr),
      shiftId: slot.shiftId,
      shiftName: slot.shiftName,
      startTime,
      endTime,
      breakMinutes,
      netHoursLabel: netLabel,
      sectorId: slot.sectorId,
      sectorName: slot.sectorName,
      sectorColor: sector?.color || 'blue',
      roleName: slot.roleName,
      required: slot.required,
      assigned: slot.assigned,
      diaristasNeeded,
      reason,
    };

    allNeeds.push(need);
    const existing = needsByDay.get(slot.day) || [];
    existing.push(need);
    needsByDay.set(slot.day, existing);
    dayTotals.set(slot.day, (dayTotals.get(slot.day) || 0) + diaristasNeeded);
  }

  let totalDiarias = 0;
  let peakDailyDiaristas = 0;
  dayTotals.forEach((cnt) => {
    totalDiarias += cnt;
    if (cnt > peakDailyDiaristas) peakDailyDiaristas = cnt;
  });

  const groupMap = new Map<
    string,
    {
      sectorId: string;
      sectorName: string;
      sectorColor: SectorColor;
      roleName: string;
      shiftName: string;
      startTime: string;
      endTime: string;
      totalDiarias: number;
      daysList: number[];
      maxPerDay: number;
    }
  >();

  for (const need of allNeeds) {
    const key = `${need.sectorId}__${need.shiftId}`;
    const cur = groupMap.get(key) || {
      sectorId: need.sectorId,
      sectorName: need.sectorName,
      sectorColor: need.sectorColor,
      roleName: need.roleName,
      shiftName: need.shiftName,
      startTime: need.startTime,
      endTime: need.endTime,
      totalDiarias: 0,
      daysList: [],
      maxPerDay: 0,
    };
    cur.totalDiarias += need.diaristasNeeded;
    if (!cur.daysList.includes(need.day)) cur.daysList.push(need.day);
    if (need.diaristasNeeded > cur.maxPerDay) cur.maxPerDay = need.diaristasNeeded;
    groupMap.set(key, cur);
  }

  const groupSummaries: DiaristaGroupSummary[] = Array.from(groupMap.entries())
    .map(([key, g]) => {
      g.daysList.sort((a, b) => a - b);
      let recommendationType: DiaristaGroupSummary['recommendationType'] = 'diarista_pontual';
      let recommendationText = `Contratar ${g.maxPerDay} diarista(s) eventual(is) para cobrir ${g.totalDiarias} diária(s) pontual(is) no mês (sem habitualidade com o mesmo prestador).`;

      if (g.totalDiarias >= 16) {
        recommendationType = 'avaliar_clt';
        recommendationText = `Déficit recorrente (${g.totalDiarias} diárias no mês). Recomenda-se contratar ${Math.max(1, g.maxPerDay)} colaborador(a) CLT fixo(a) para esta função ou usar cobertura intermitente imediata.`;
      } else if (g.totalDiarias >= 6) {
        recommendationType = 'contrato_intermitente';
        recommendationText = `Demanda intermediária (${g.totalDiarias} diárias em ${g.daysList.length} dias). Ideal para contrato intermitente (Art. 443 §3º CLT) ou rodízio entre diaristas/freelancers formalizados.`;
      }

      return {
        key,
        ...g,
        recommendationType,
        recommendationText,
      };
    })
    .sort((a, b) => b.totalDiarias - a.totalDiarias);

  return {
    totalDiarias,
    daysWithNeed: needsByDay.size,
    peakDailyDiaristas,
    needsByDay,
    allNeeds,
    groupSummaries,
  };
}

export function exportDiaristasToCsv(
  monthKey: string,
  title: string,
  needs: DiaristaNeed[],
): void {
  const header = [
    'Dia',
    'Data',
    'Dia da Semana',
    'Feriado',
    'Setor',
    'Função',
    'Turno',
    'Horário',
    'Necessário',
    'Escalado Fixo',
    'Diaristas Sugeridos',
    'Motivo do Déficit',
  ];

  const lines = [header.join(';')];
  needs.forEach((n) => {
    const cols = [
      String(n.day).padStart(2, '0'),
      n.dateStr.split('-').reverse().join('/'),
      WEEKDAY_NAMES_FULL[n.weekday],
      n.holidayName || '-',
      n.sectorName,
      n.roleName,
      n.shiftName,
      `${n.startTime}–${n.endTime} (${n.netHoursLabel})`,
      String(n.required),
      String(n.assigned),
      String(n.diaristasNeeded),
      n.reason,
    ].map((val) => `"${String(val).replace(/"/g, '""')}"`);
    lines.push(cols.join(';'));
  });

  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `diaristas-${monthKey}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
