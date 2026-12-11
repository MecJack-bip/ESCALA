import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  ContractRegime,
  Employee,
  EmployeeGender,
  Role,
  Sector,
  Shift,
} from '../types';
import { removeEmployee, saveEmployee, StorageMode } from '../utils/dataStore';
import { WEEKDAY_NAMES_SHORT } from '../utils/scheduleEngine';

interface Props {
  uid: string;
  storageMode: StorageMode;
  sectors: Sector[];
  roles: Role[];
  shifts: Shift[];
  employees: Employee[];
}

export const EmployeesView: React.FC<Props> = ({
  uid,
  storageMode,
  sectors,
  roles,
  shifts,
  employees,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [gender, setGender] = useState<EmployeeGender>('F');
  const [contractRegime, setContractRegime] = useState<ContractRegime>('5x2');
  const [weeklyHoursLimit, setWeeklyHoursLimit] = useState(42);
  const [preferredShiftId, setPreferredShiftId] = useState('');
  const [unavailableWeekdays, setUnavailableWeekdays] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [sectorFilter, setSectorFilter] = useState('all');

  const effectiveSectorId = sectorId || sectors[0]?.id || '';
  const sectorRoles = useMemo(
    () => roles.filter((r) => r.sectorId === effectiveSectorId),
    [roles, effectiveSectorId],
  );
  const effectiveRoleId =
    sectorRoles.some((r) => r.id === roleId) ? roleId : sectorRoles[0]?.id || '';
  const sectorShifts = useMemo(
    () => shifts.filter((s) => s.sectorId === effectiveSectorId),
    [shifts, effectiveSectorId],
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSectorId(sectors[0]?.id || '');
    setRoleId('');
    setGender('F');
    setContractRegime('5x2');
    setWeeklyHoursLimit(42);
    setPreferredShiftId('');
    setUnavailableWeekdays([]);
    setActive(true);
  };

  const toggleUnavailableDay = (dayStr: string) => {
    setUnavailableWeekdays((prev) =>
      prev.includes(dayStr) ? prev.filter((d) => d !== dayStr) : [...prev, dayStr],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || !effectiveSectorId || !effectiveRoleId) return;
    setSaving(true);

    const payload = {
      name: name.trim().slice(0, 100),
      sectorId: effectiveSectorId,
      roleId: effectiveRoleId,
      gender,
      contractRegime,
      weeklyHoursLimit: Math.max(10, Math.min(44, Math.round(weeklyHoursLimit))),
      preferredShiftId: preferredShiftId || '',
      unavailableWeekdays: unavailableWeekdays.slice(0, 7),
      active,
    };

    try {
      await saveEmployee(storageMode, uid, editingId, payload);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (emp: Employee) => {
    await removeEmployee(storageMode, emp.id);
  };

  const sectorMap = new Map(sectors.map((s) => [s.id, s]));
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));

  const filteredEmployees = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return employees.filter((e) => {
      if (sectorFilter !== 'all' && e.sectorId !== sectorFilter) return false;
      if (!q) return true;
      const roleName = roleMap.get(e.roleId)?.name.toLowerCase() || '';
      return e.name.toLowerCase().includes(q) || roleName.includes(q);
    });
  }, [employees, searchTerm, sectorFilter, roleMap]);

  return (
    <div className="space-y-8 max-w-6xl">
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-semibold text-slate-900">Cadastro de Colaboradores</h2>
        <p className="text-sm text-slate-500 mt-1">
          Vincule cada pessoa ao setor, função, regime contratual e preferências de turno para o motor legal de escalas.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            {editingId ? 'Editar Colaborador' : 'Novo Colaborador'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Cancelar edição
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-medium text-slate-700">Nome completo</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Ana Paula Ferreira"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Setor</label>
            <select
              required
              value={effectiveSectorId}
              onChange={(e) => {
                setSectorId(e.target.value);
                setRoleId('');
                setPreferredShiftId('');
              }}
              disabled={sectors.length === 0}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {sectors.length === 0 ? (
                <option value="">Cadastre um setor primeiro</option>
              ) : (
                sectors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Função</label>
            <select
              required
              value={effectiveRoleId}
              onChange={(e) => setRoleId(e.target.value)}
              disabled={sectorRoles.length === 0}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {sectorRoles.length === 0 ? (
                <option value="">Sem funções neste setor</option>
              ) : (
                sectorRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">
              Gênero (Art. 386 CLT)
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as EmployeeGender)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="F">Feminino (rodízio dom. quinzenal)</option>
              <option value="M">Masculino</option>
              <option value="O">Outro / Prefere não informar</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Regime de escala</label>
            <select
              value={contractRegime}
              onChange={(e) => setContractRegime(e.target.value as ContractRegime)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="5x2">5x2 (Regra geral EC 141/2026)</option>
              <option value="6x1_acordo">6x1 (Somente com acordo coletivo)</option>
              <option value="12x36">12x36 (Plantão alternado)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">
              Limite semanal (horas)
            </label>
            <input
              type="number"
              min={10}
              max={44}
              value={weeklyHoursLimit}
              onChange={(e) => setWeeklyHoursLimit(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Turno preferencial</label>
            <select
              value={preferredShiftId}
              onChange={(e) => setPreferredShiftId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">Sem preferência</option>
              {sectorShifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime}–{s.endTime})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              Dias fixos de indisponibilidade (opcional — ex.: faculdade ou folga fixa)
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {WEEKDAY_NAMES_SHORT.map((label, idx) => {
                const key = String(idx);
                const selected = unavailableWeekdays.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleUnavailableDay(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-5">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span className="text-sm text-slate-700">Colaborador ativo</span>
            </label>

            <button
              type="submit"
              disabled={saving || !effectiveSectorId || !effectiveRoleId}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Atualizar colaborador' : 'Adicionar colaborador'}
            </button>
          </div>
        </div>
      </form>

      {/* Tabela de Colaboradores */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-semibold text-slate-900">Equipe Cadastrada</h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {employees.filter((e) => e.active).length} ativos · {employees.length} total
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar nome ou função..."
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <select
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">Todos os setores</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredEmployees.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {employees.length === 0
              ? 'Nenhum colaborador cadastrado ainda. Adicione sua equipe acima para gerar escalas.'
              : 'Nenhum colaborador encontrado para os filtros aplicados.'}
          </div>
        ) : (
          <>
            {/* Cartões para celular */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredEmployees.map((emp) => {
                const sec = sectorMap.get(emp.sectorId);
                const rol = roleMap.get(emp.roleId);
                const prefShift = emp.preferredShiftId
                  ? shiftMap.get(emp.preferredShiftId)
                  : undefined;
                return (
                  <div key={emp.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {emp.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {sec?.name || 'Setor'} · {rol?.name || 'Função'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(emp.id);
                            setName(emp.name);
                            setSectorId(emp.sectorId);
                            setRoleId(emp.roleId);
                            setGender(emp.gender);
                            setContractRegime(emp.contractRegime);
                            setWeeklyHoursLimit(emp.weeklyHoursLimit);
                            setPreferredShiftId(emp.preferredShiftId);
                            setUnavailableWeekdays(emp.unavailableWeekdays);
                            setActive(emp.active);
                          }}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                          title="Editar colaborador"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(emp)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50"
                          title="Excluir colaborador"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                      <span>
                        {emp.contractRegime.toUpperCase()} · {emp.weeklyHoursLimit}h/sem
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">
                        {emp.gender === 'F' ? 'Art. 386 CLT' : emp.gender === 'M' ? 'Masc.' : 'Outro'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">
                        {prefShift ? prefShift.name : 'Sem pref.'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={emp.active ? 'text-emerald-700 font-sans font-medium' : 'text-slate-400 font-sans'}>
                        {emp.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tabela Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Colaborador</th>
                    <th className="py-3 px-4">Setor / Função</th>
                    <th className="py-3 px-4">Escala / Limite</th>
                    <th className="py-3 px-4">Turno Preferencial</th>
                    <th className="py-3 px-4">Situação</th>
                    <th className="py-3 px-6 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredEmployees.map((emp) => {
                    const sec = sectorMap.get(emp.sectorId);
                    const rol = roleMap.get(emp.roleId);
                    const prefShift = emp.preferredShiftId
                      ? shiftMap.get(emp.preferredShiftId)
                      : undefined;
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-6">
                          <div className="font-medium text-slate-900">{emp.name}</div>
                          <div className="text-xs text-slate-500">
                            {emp.gender === 'F'
                              ? 'Feminino (Art. 386 CLT)'
                              : emp.gender === 'M'
                                ? 'Masculino'
                                : 'Outro'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <div>{sec?.name || 'Setor'}</div>
                          <div className="text-xs text-slate-500">{rol?.name || 'Função'}</div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                          {emp.contractRegime.toUpperCase()} · {emp.weeklyHoursLimit}h/sem
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {prefShift ? `${prefShift.name} (${prefShift.startTime})` : 'Qualquer'}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          {emp.active ? (
                            <span className="text-emerald-700">Ativo</span>
                          ) : (
                            <span className="text-slate-400">Inativo</span>
                          )}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(emp.id);
                                setName(emp.name);
                                setSectorId(emp.sectorId);
                                setRoleId(emp.roleId);
                                setGender(emp.gender);
                                setContractRegime(emp.contractRegime);
                                setWeeklyHoursLimit(emp.weeklyHoursLimit);
                                setPreferredShiftId(emp.preferredShiftId);
                                setUnavailableWeekdays(emp.unavailableWeekdays);
                                setActive(emp.active);
                              }}
                              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                              title="Editar colaborador"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(emp)}
                              className="p-2 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50"
                              title="Excluir colaborador"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
