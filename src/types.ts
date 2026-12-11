export type LaborRegime = 'ec141_42h' | 'ec141_40h' | 'clt_44h_acordo';
export type SectorColor = 'slate' | 'blue' | 'emerald' | 'amber' | 'indigo' | 'rose';
export type EmployeeGender = 'F' | 'M' | 'O';
export type ContractRegime = '5x2' | '6x1_acordo' | '12x36';
export type ScheduleStatus = 'draft' | 'finalized';

export interface OperatingDay {
  weekday: number; // 0=Dom .. 6=Sab
  isOpen: boolean;
  openTime: string; // HH:MM
  closeTime: string; // HH:MM
}

export interface Establishment {
  id: string;
  ownerId: string;
  name: string;
  segment: string;
  regime: LaborRegime;
  preferConsecutiveRest: boolean;
  allowSundayWork: boolean;
  breakMinutesDefault: number;
  operatingDays: string[]; // 7 strings: "open|HH:MM|HH:MM" | "closed|00:00|00:00"
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Sector {
  id: string;
  ownerId: string;
  name: string;
  color: SectorColor;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Role {
  id: string;
  ownerId: string;
  sectorId: string;
  name: string;
  dailyHoursMinutes: number;
  requiresSundayRotation: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Shift {
  id: string;
  ownerId: string;
  name: string;
  sectorId: string;
  roleId: string; // '' = qualquer função do setor
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  breakMinutes: number;
  weekdayCount: number;
  saturdayCount: number;
  sundayCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  ownerId: string;
  name: string;
  sectorId: string;
  roleId: string;
  gender: EmployeeGender;
  contractRegime: ContractRegime;
  weeklyHoursLimit: number;
  preferredShiftId: string; // '' = sem preferência
  unavailableWeekdays: string[]; // ['0', '6', ...]
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DayCellType = 'WORK' | 'DSR' | 'DSR_DOM' | 'CLOSED';

export interface ParsedDayCell {
  type: DayCellType;
  shiftId?: string;
  shiftName?: string;
  startTime?: string;
  endTime?: string;
  breakMinutes?: number;
  sectorColor?: SectorColor;
}

export interface Schedule {
  id: string;
  ownerId: string;
  monthKey: string; // YYYY-MM
  title: string;
  regimeApplied: LaborRegime;
  weeklyHoursTarget: number;
  divisor: number;
  totalEmployees: number;
  coveragePercent: number;
  alertsCount: number;
  status: ScheduleStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ScheduleRow {
  id: string;
  ownerId: string;
  scheduleId: string;
  employeeId: string;
  employeeName: string;
  sectorName: string;
  roleName: string;
  gender: EmployeeGender;
  days: string[]; // 28..31 encoded strings
  totalWorkMinutes: number;
  totalRestDays: number;
  sundaysWorked: number;
  sundaysOff: number;
  complianceWarnings: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShiftCoverageSlot {
  day: number;
  weekday: number;
  shiftId: string;
  shiftName: string;
  sectorId: string;
  sectorName: string;
  roleName: string;
  required: number;
  assigned: number;
}

export interface DiaristaNeed {
  day: number;
  weekday: number;
  dateStr: string;
  holidayName: string | null;
  shiftId: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  netHoursLabel: string;
  sectorId: string;
  sectorName: string;
  sectorColor: SectorColor;
  roleName: string;
  required: number;
  assigned: number;
  diaristasNeeded: number;
  reason: string;
}

export interface DiaristaGroupSummary {
  key: string;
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
  recommendationType: 'diarista_pontual' | 'contrato_intermitente' | 'avaliar_clt';
  recommendationText: string;
}

export interface DiaristaPlanSummary {
  totalDiarias: number;
  daysWithNeed: number;
  peakDailyDiaristas: number;
  needsByDay: Map<number, DiaristaNeed[]>;
  allNeeds: DiaristaNeed[];
  groupSummaries: DiaristaGroupSummary[];
}
