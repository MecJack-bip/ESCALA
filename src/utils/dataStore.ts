import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Employee,
  Establishment,
  Role,
  Schedule,
  ScheduleRow,
  Sector,
  Shift,
} from '../types';

export type StorageMode = 'cloud' | 'local';

const LOCAL_STORAGE_KEY = 'escalalegal_local_workspace_v1';
const LOCAL_EVENT = 'escalalegal-local-update';

export interface LocalDatabase {
  establishment: Establishment | null;
  sectors: Sector[];
  roles: Role[];
  shifts: Shift[];
  employees: Employee[];
  schedules: Schedule[];
  scheduleRows: Record<string, ScheduleRow[]>; // scheduleId -> rows
}

function emptyLocalDb(): LocalDatabase {
  return {
    establishment: null,
    sectors: [],
    roles: [],
    shifts: [],
    employees: [],
    schedules: [],
    scheduleRows: {},
  };
}

export function readLocalDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return emptyLocalDb();
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      establishment: parsed.establishment ?? null,
      sectors: Array.isArray(parsed.sectors) ? parsed.sectors : [],
      roles: Array.isArray(parsed.roles) ? parsed.roles : [],
      shifts: Array.isArray(parsed.shifts) ? parsed.shifts : [],
      employees: Array.isArray(parsed.employees) ? parsed.employees : [],
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
      scheduleRows:
        parsed.scheduleRows && typeof parsed.scheduleRows === 'object' ? parsed.scheduleRows : {},
    };
  } catch {
    return emptyLocalDb();
  }
}

export function writeLocalDb(next: LocalDatabase): void {
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(LOCAL_EVENT));
}

export function subscribeLocalDb(listener: () => void): () => void {
  window.addEventListener(LOCAL_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(LOCAL_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// --- Establishment ---
export async function saveEstablishment(
  mode: StorageMode,
  uid: string,
  existingId: string | null,
  data: Omit<Establishment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    store.establishment = {
      id: existingId || 'local_est',
      ownerId: uid,
      ...data,
      createdAt: store.establishment?.createdAt || now,
      updatedAt: now,
    };
    writeLocalDb(store);
    return;
  }

  const ts = serverTimestamp();
  try {
    if (existingId) {
      await updateDoc(doc(db, 'establishments', existingId), {
        ...data,
        updatedAt: ts,
      });
    } else {
      await setDoc(doc(db, 'establishments', uid), {
        ownerId: uid,
        ...data,
        createdAt: ts,
        updatedAt: ts,
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `establishments/${existingId || uid}`,
    );
  }
}

// --- Sectors ---
export async function saveSector(
  mode: StorageMode,
  uid: string,
  editingId: string | null,
  data: Omit<Sector, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    if (editingId) {
      store.sectors = store.sectors.map((s) =>
        s.id === editingId ? { ...s, ...data, updatedAt: now } : s,
      );
    } else {
      store.sectors.push({
        id: makeLocalId('sec'),
        ownerId: uid,
        ...data,
        createdAt: now,
        updatedAt: now,
      });
    }
    writeLocalDb(store);
    return;
  }

  const ts = serverTimestamp();
  try {
    if (editingId) {
      await updateDoc(doc(db, 'sectors', editingId), { ...data, updatedAt: ts });
    } else {
      await addDoc(collection(db, 'sectors'), {
        ownerId: uid,
        ...data,
        createdAt: ts,
        updatedAt: ts,
      });
    }
  } catch (err) {
    handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'sectors');
  }
}

export async function removeSector(mode: StorageMode, id: string): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    store.sectors = store.sectors.filter((s) => s.id !== id);
    writeLocalDb(store);
    return;
  }
  try {
    await deleteDoc(doc(db, 'sectors', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sectors/${id}`);
  }
}

// --- Roles ---
export async function saveRole(
  mode: StorageMode,
  uid: string,
  editingId: string | null,
  data: Omit<Role, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    if (editingId) {
      store.roles = store.roles.map((r) =>
        r.id === editingId ? { ...r, ...data, updatedAt: now } : r,
      );
    } else {
      store.roles.push({
        id: makeLocalId('rol'),
        ownerId: uid,
        ...data,
        createdAt: now,
        updatedAt: now,
      });
    }
    writeLocalDb(store);
    return;
  }

  const ts = serverTimestamp();
  try {
    if (editingId) {
      await updateDoc(doc(db, 'roles', editingId), { ...data, updatedAt: ts });
    } else {
      await addDoc(collection(db, 'roles'), {
        ownerId: uid,
        ...data,
        createdAt: ts,
        updatedAt: ts,
      });
    }
  } catch (err) {
    handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'roles');
  }
}

export async function removeRole(mode: StorageMode, id: string): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    store.roles = store.roles.filter((r) => r.id !== id);
    writeLocalDb(store);
    return;
  }
  try {
    await deleteDoc(doc(db, 'roles', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `roles/${id}`);
  }
}

// --- Shifts ---
export async function saveShift(
  mode: StorageMode,
  uid: string,
  editingId: string | null,
  data: Omit<Shift, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    if (editingId) {
      store.shifts = store.shifts.map((s) =>
        s.id === editingId ? { ...s, ...data, updatedAt: now } : s,
      );
    } else {
      store.shifts.push({
        id: makeLocalId('shf'),
        ownerId: uid,
        ...data,
        createdAt: now,
        updatedAt: now,
      });
    }
    writeLocalDb(store);
    return;
  }

  const ts = serverTimestamp();
  try {
    if (editingId) {
      await updateDoc(doc(db, 'shifts', editingId), { ...data, updatedAt: ts });
    } else {
      await addDoc(collection(db, 'shifts'), {
        ownerId: uid,
        ...data,
        createdAt: ts,
        updatedAt: ts,
      });
    }
  } catch (err) {
    handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'shifts');
  }
}

export async function removeShift(mode: StorageMode, id: string): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    store.shifts = store.shifts.filter((s) => s.id !== id);
    writeLocalDb(store);
    return;
  }
  try {
    await deleteDoc(doc(db, 'shifts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `shifts/${id}`);
  }
}

// --- Employees ---
export async function saveEmployee(
  mode: StorageMode,
  uid: string,
  editingId: string | null,
  data: Omit<Employee, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    if (editingId) {
      store.employees = store.employees.map((e) =>
        e.id === editingId ? { ...e, ...data, updatedAt: now } : e,
      );
    } else {
      store.employees.push({
        id: makeLocalId('emp'),
        ownerId: uid,
        ...data,
        createdAt: now,
        updatedAt: now,
      });
    }
    writeLocalDb(store);
    return;
  }

  const ts = serverTimestamp();
  try {
    if (editingId) {
      await updateDoc(doc(db, 'employees', editingId), { ...data, updatedAt: ts });
    } else {
      await addDoc(collection(db, 'employees'), {
        ownerId: uid,
        ...data,
        createdAt: ts,
        updatedAt: ts,
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      editingId ? OperationType.UPDATE : OperationType.CREATE,
      'employees',
    );
  }
}

export async function removeEmployee(mode: StorageMode, id: string): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    store.employees = store.employees.filter((e) => e.id !== id);
    writeLocalDb(store);
    return;
  }
  try {
    await deleteDoc(doc(db, 'employees', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `employees/${id}`);
  }
}

// --- Schedules ---
export async function createGeneratedSchedule(
  mode: StorageMode,
  uid: string,
  scheduleData: Omit<Schedule, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  rowsData: Omit<ScheduleRow, 'id' | 'ownerId' | 'scheduleId' | 'createdAt' | 'updatedAt'>[],
): Promise<string> {
  const scheduleId = `sch_${scheduleData.monthKey.replace('-', '')}_${Date.now()}`;

  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    store.schedules.unshift({
      id: scheduleId,
      ownerId: uid,
      ...scheduleData,
      createdAt: now,
      updatedAt: now,
    });
    store.scheduleRows[scheduleId] = rowsData.map((r) => ({
      id: `row_${r.employeeId}`,
      ownerId: uid,
      scheduleId,
      ...r,
      createdAt: now,
      updatedAt: now,
    }));
    writeLocalDb(store);
    return scheduleId;
  }

  const ts = serverTimestamp();
  try {
    await setDoc(doc(db, 'schedules', scheduleId), {
      ownerId: uid,
      ...scheduleData,
      createdAt: ts,
      updatedAt: ts,
    });

    const batch = writeBatch(db);
    rowsData.forEach((row) => {
      const rowRef = doc(db, `schedules/${scheduleId}/rows`, `row_${row.employeeId}`);
      batch.set(rowRef, {
        ownerId: uid,
        scheduleId,
        ...row,
        createdAt: ts,
        updatedAt: ts,
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'schedules');
  }
  return scheduleId;
}

export async function updateScheduleCellAndStats(
  mode: StorageMode,
  scheduleId: string,
  rowId: string,
  rowPatch: Pick<
    ScheduleRow,
    | 'days'
    | 'totalWorkMinutes'
    | 'totalRestDays'
    | 'sundaysWorked'
    | 'sundaysOff'
    | 'complianceWarnings'
  >,
  schedulePatch?: Pick<Schedule, 'coveragePercent' | 'alertsCount'>,
): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    const list = store.scheduleRows[scheduleId] || [];
    store.scheduleRows[scheduleId] = list.map((r) =>
      r.id === rowId ? { ...r, ...rowPatch, updatedAt: now } : r,
    );
    if (schedulePatch) {
      store.schedules = store.schedules.map((s) =>
        s.id === scheduleId ? { ...s, ...schedulePatch, updatedAt: now } : s,
      );
    }
    writeLocalDb(store);
    return;
  }

  const ts = serverTimestamp();
  try {
    await updateDoc(doc(db, `schedules/${scheduleId}/rows`, rowId), {
      ...rowPatch,
      updatedAt: ts,
    });
    if (schedulePatch) {
      await updateDoc(doc(db, 'schedules', scheduleId), {
        ...schedulePatch,
        updatedAt: ts,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `schedules/${scheduleId}/rows/${rowId}`);
  }
}

export async function finalizeScheduleById(mode: StorageMode, scheduleId: string): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    store.schedules = store.schedules.map((s) =>
      s.id === scheduleId ? { ...s, status: 'finalized', updatedAt: now } : s,
    );
    writeLocalDb(store);
    return;
  }
  try {
    await updateDoc(doc(db, 'schedules', scheduleId), {
      status: 'finalized',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `schedules/${scheduleId}`);
  }
}

export async function deleteScheduleById(
  mode: StorageMode,
  scheduleId: string,
  rowIds: string[],
): Promise<void> {
  if (mode === 'local') {
    const store = readLocalDb();
    store.schedules = store.schedules.filter((s) => s.id !== scheduleId);
    delete store.scheduleRows[scheduleId];
    writeLocalDb(store);
    return;
  }
  try {
    const batch = writeBatch(db);
    rowIds.forEach((rid) => {
      batch.delete(doc(db, `schedules/${scheduleId}/rows`, rid));
    });
    await batch.commit();
    await deleteDoc(doc(db, 'schedules', scheduleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `schedules/${scheduleId}`);
  }
}
