import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Employee, Role, Sector, Shift } from '../types';
import { readLocalDb, StorageMode, writeLocalDb } from './dataStore';
import { serializeOperatingDays } from './scheduleEngine';

export async function seedExampleWorkspace(
  uid: string,
  mode: StorageMode = 'cloud',
): Promise<void> {
  const opDays = serializeOperatingDays([
    { weekday: 0, isOpen: true, openTime: '07:00', closeTime: '15:00' },
    { weekday: 1, isOpen: true, openTime: '06:00', closeTime: '21:00' },
    { weekday: 2, isOpen: true, openTime: '06:00', closeTime: '21:00' },
    { weekday: 3, isOpen: true, openTime: '06:00', closeTime: '21:00' },
    { weekday: 4, isOpen: true, openTime: '06:00', closeTime: '21:00' },
    { weekday: 5, isOpen: true, openTime: '06:00', closeTime: '22:00' },
    { weekday: 6, isOpen: true, openTime: '06:00', closeTime: '22:00' },
  ]);

  const prefix = uid.slice(0, 6);
  const sectorsData: Omit<Sector, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
    {
      id: `sec_atend_${prefix}`,
      name: 'Atendimento & Caixa',
      color: 'blue',
      description: 'Recepção de clientes, balcão de café e operação de caixa.',
    },
    {
      id: `sec_prod_${prefix}`,
      name: 'Produção & Cozinha',
      color: 'amber',
      description: 'Panificação, confeitaria e preparo diário.',
    },
    {
      id: `sec_est_${prefix}`,
      name: 'Estoque & Reposição',
      color: 'emerald',
      description: 'Recebimento de mercadorias, organização e reposição de loja.',
    },
  ];

  const rolesData: Omit<Role, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
    {
      id: `rol_caixa_${prefix}`,
      sectorId: sectorsData[0].id,
      name: 'Operador(a) de Caixa',
      dailyHoursMinutes: 504,
      requiresSundayRotation: true,
    },
    {
      id: `rol_atend_${prefix}`,
      sectorId: sectorsData[0].id,
      name: 'Atendente de Balcão',
      dailyHoursMinutes: 504,
      requiresSundayRotation: true,
    },
    {
      id: `rol_padeiro_${prefix}`,
      sectorId: sectorsData[1].id,
      name: 'Padeiro / Confeiteiro',
      dailyHoursMinutes: 504,
      requiresSundayRotation: true,
    },
    {
      id: `rol_estoq_${prefix}`,
      sectorId: sectorsData[2].id,
      name: 'Auxiliar de Estoque',
      dailyHoursMinutes: 504,
      requiresSundayRotation: false,
    },
  ];

  const shiftsData: Omit<Shift, 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
    {
      id: `shf_at_man_${prefix}`,
      name: 'Manhã Abertura',
      sectorId: sectorsData[0].id,
      roleId: rolesData[0].id,
      startTime: '06:30',
      endTime: '15:54',
      breakMinutes: 60,
      weekdayCount: 1,
      saturdayCount: 1,
      sundayCount: 1,
    },
    {
      id: `shf_at_bal_${prefix}`,
      name: 'Manhã Balcão',
      sectorId: sectorsData[0].id,
      roleId: rolesData[1].id,
      startTime: '07:00',
      endTime: '16:24',
      breakMinutes: 60,
      weekdayCount: 1,
      saturdayCount: 2,
      sundayCount: 1,
    },
    {
      id: `shf_at_tar_${prefix}`,
      name: 'Tarde Fechamento',
      sectorId: sectorsData[0].id,
      roleId: '',
      startTime: '12:36',
      endTime: '22:00',
      breakMinutes: 60,
      weekdayCount: 2,
      saturdayCount: 2,
      sundayCount: 0,
    },
    {
      id: `shf_pr_mad_${prefix}`,
      name: 'Produção Manhã',
      sectorId: sectorsData[1].id,
      roleId: rolesData[2].id,
      startTime: '05:30',
      endTime: '14:54',
      breakMinutes: 60,
      weekdayCount: 2,
      saturdayCount: 2,
      sundayCount: 1,
    },
    {
      id: `shf_es_dia_${prefix}`,
      name: 'Comercial Estoque',
      sectorId: sectorsData[2].id,
      roleId: rolesData[3].id,
      startTime: '08:00',
      endTime: '17:24',
      breakMinutes: 60,
      weekdayCount: 2,
      saturdayCount: 1,
      sundayCount: 0,
    },
  ];

  const employeesSeed = [
    { name: 'Ana Paula Ferreira', sectorId: sectorsData[0].id, roleId: rolesData[0].id, gender: 'F' as const, pref: shiftsData[0].id },
    { name: 'Beatriz Oliveira', sectorId: sectorsData[0].id, roleId: rolesData[0].id, gender: 'F' as const, pref: shiftsData[2].id },
    { name: 'Camila Santos', sectorId: sectorsData[0].id, roleId: rolesData[1].id, gender: 'F' as const, pref: shiftsData[1].id },
    { name: 'Daniel Costa', sectorId: sectorsData[0].id, roleId: rolesData[1].id, gender: 'M' as const, pref: shiftsData[1].id },
    { name: 'Eduardo Almeida', sectorId: sectorsData[0].id, roleId: rolesData[1].id, gender: 'M' as const, pref: shiftsData[2].id },
    { name: 'Fernanda Lima', sectorId: sectorsData[0].id, roleId: rolesData[0].id, gender: 'F' as const, pref: shiftsData[2].id },
    { name: 'Gabriel Ribeiro', sectorId: sectorsData[1].id, roleId: rolesData[2].id, gender: 'M' as const, pref: shiftsData[3].id },
    { name: 'Helena Martins', sectorId: sectorsData[1].id, roleId: rolesData[2].id, gender: 'F' as const, pref: shiftsData[3].id },
    { name: 'Igor Carvalho', sectorId: sectorsData[1].id, roleId: rolesData[2].id, gender: 'M' as const, pref: shiftsData[3].id },
    { name: 'Juliana Rocha', sectorId: sectorsData[2].id, roleId: rolesData[3].id, gender: 'F' as const, pref: shiftsData[4].id },
    { name: 'Lucas Mendes', sectorId: sectorsData[2].id, roleId: rolesData[3].id, gender: 'M' as const, pref: shiftsData[4].id },
    { name: 'Mariana Souza', sectorId: sectorsData[2].id, roleId: rolesData[3].id, gender: 'F' as const, pref: shiftsData[4].id },
  ];

  if (mode === 'local') {
    const store = readLocalDb();
    const now = new Date().toISOString();
    store.establishment = {
      id: 'local_est',
      ownerId: uid,
      name: 'Empório & Padaria Central',
      segment: 'Comércio e Alimentação',
      regime: 'ec141_42h',
      preferConsecutiveRest: true,
      allowSundayWork: true,
      breakMinutesDefault: 60,
      operatingDays: opDays,
      createdAt: now,
      updatedAt: now,
    };
    store.sectors = sectorsData.map((s) => ({
      ...s,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    }));
    store.roles = rolesData.map((r) => ({
      ...r,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    }));
    store.shifts = shiftsData.map((sh) => ({
      ...sh,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    }));
    store.employees = employeesSeed.map((e, i): Employee => ({
      id: `emp_demo_${i + 1}_${prefix}`,
      ownerId: uid,
      name: e.name,
      sectorId: e.sectorId,
      roleId: e.roleId,
      gender: e.gender,
      contractRegime: '5x2',
      weeklyHoursLimit: 42,
      preferredShiftId: e.pref,
      unavailableWeekdays: [],
      active: true,
      createdAt: now,
      updatedAt: now,
    }));
    writeLocalDb(store);
    return;
  }

  const ts = serverTimestamp();

  try {
    await setDoc(doc(db, 'establishments', uid), {
      ownerId: uid,
      name: 'Empório & Padaria Central',
      segment: 'Comércio e Alimentação',
      regime: 'ec141_42h',
      preferConsecutiveRest: true,
      allowSundayWork: true,
      breakMinutesDefault: 60,
      operatingDays: opDays,
      createdAt: ts,
      updatedAt: ts,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `establishments/${uid}`);
  }

  for (const s of sectorsData) {
    try {
      await setDoc(doc(db, 'sectors', s.id), {
        ownerId: uid,
        name: s.name,
        color: s.color,
        description: s.description,
        createdAt: ts,
        updatedAt: ts,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sectors/${s.id}`);
    }
  }

  for (const r of rolesData) {
    try {
      await setDoc(doc(db, 'roles', r.id), {
        ownerId: uid,
        sectorId: r.sectorId,
        name: r.name,
        dailyHoursMinutes: r.dailyHoursMinutes,
        requiresSundayRotation: r.requiresSundayRotation,
        createdAt: ts,
        updatedAt: ts,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `roles/${r.id}`);
    }
  }

  for (const sh of shiftsData) {
    try {
      await setDoc(doc(db, 'shifts', sh.id), {
        ownerId: uid,
        name: sh.name,
        sectorId: sh.sectorId,
        roleId: sh.roleId,
        startTime: sh.startTime,
        endTime: sh.endTime,
        breakMinutes: sh.breakMinutes,
        weekdayCount: sh.weekdayCount,
        saturdayCount: sh.saturdayCount,
        sundayCount: sh.sundayCount,
        createdAt: ts,
        updatedAt: ts,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `shifts/${sh.id}`);
    }
  }

  for (let i = 0; i < employeesSeed.length; i++) {
    const e = employeesSeed[i];
    const id = `emp_demo_${i + 1}_${prefix}`;
    try {
      await setDoc(doc(db, 'employees', id), {
        ownerId: uid,
        name: e.name,
        sectorId: e.sectorId,
        roleId: e.roleId,
        gender: e.gender,
        contractRegime: '5x2',
        weeklyHoursLimit: 42,
        preferredShiftId: e.pref,
        unavailableWeekdays: [],
        active: true,
        createdAt: ts,
        updatedAt: ts,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `employees/${id}`);
    }
  }
}
