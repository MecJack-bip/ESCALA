import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Employee, Role, Sector, SectorColor, Shift } from '../types';
import { removeRole, removeSector, saveRole, saveSector, StorageMode } from '../utils/dataStore';

interface Props {
  uid: string;
  storageMode: StorageMode;
  sectors: Sector[];
  roles: Role[];
  shifts: Shift[];
  employees: Employee[];
}

const COLOR_OPTIONS: { value: SectorColor; label: string; dotClass: string }[] = [
  { value: 'blue', label: 'Azul', dotClass: 'bg-blue-600' },
  { value: 'emerald', label: 'Verde', dotClass: 'bg-emerald-600' },
  { value: 'amber', label: 'Âmbar', dotClass: 'bg-amber-600' },
  { value: 'indigo', label: 'Índigo', dotClass: 'bg-indigo-600' },
  { value: 'rose', label: 'Rosa', dotClass: 'bg-rose-600' },
  { value: 'slate', label: 'Neutro', dotClass: 'bg-slate-600' },
];

export const SectorsRolesView: React.FC<Props> = ({
  uid,
  storageMode,
  sectors,
  roles,
  shifts,
  employees,
}) => {
  // Setor form
  const [editingSectorId, setEditingSectorId] = useState<string | null>(null);
  const [sectorName, setSectorName] = useState('');
  const [sectorColor, setSectorColor] = useState<SectorColor>('blue');
  const [sectorDesc, setSectorDesc] = useState('');
  const [savingSector, setSavingSector] = useState(false);

  // Função form
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleSectorId, setRoleSectorId] = useState('');
  const [roleDailyMinutes, setRoleDailyMinutes] = useState(504); // 8h24
  const [roleSundayRot, setRoleSundayRot] = useState(true);
  const [savingRole, setSavingRole] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetSectorForm = () => {
    setEditingSectorId(null);
    setSectorName('');
    setSectorColor('blue');
    setSectorDesc('');
  };

  const resetRoleForm = () => {
    setEditingRoleId(null);
    setRoleName('');
    setRoleSectorId(sectors[0]?.id || '');
    setRoleDailyMinutes(504);
    setRoleSundayRot(true);
  };

  const handleSaveSector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sectorName.trim().length < 2) return;
    setSavingSector(true);
    setErrorMsg(null);
    try {
      await saveSector(storageMode, uid, editingSectorId, {
        name: sectorName.trim().slice(0, 80),
        color: sectorColor,
        description: sectorDesc.trim().slice(0, 240),
      });
      resetSectorForm();
    } finally {
      setSavingSector(false);
    }
  };

  const handleDeleteSector = async (sector: Sector) => {
    const hasLinked =
      roles.some((r) => r.sectorId === sector.id) ||
      shifts.some((s) => s.sectorId === sector.id) ||
      employees.some((e) => e.sectorId === sector.id);
    if (hasLinked) {
      setErrorMsg(
        `Remova primeiro as funções, turnos e colaboradores vinculados ao setor "${sector.name}".`,
      );
      return;
    }
    setErrorMsg(null);
    await removeSector(storageMode, sector.id);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSector = roleSectorId || sectors[0]?.id;
    if (roleName.trim().length < 2 || !targetSector) return;
    setSavingRole(true);
    setErrorMsg(null);
    try {
      await saveRole(storageMode, uid, editingRoleId, {
        sectorId: targetSector,
        name: roleName.trim().slice(0, 80),
        dailyHoursMinutes: Math.max(60, Math.min(720, Math.round(roleDailyMinutes))),
        requiresSundayRotation: roleSundayRot,
      });
      resetRoleForm();
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (role: Role) => {
    const hasLinked =
      employees.some((e) => e.roleId === role.id) || shifts.some((s) => s.roleId === role.id);
    if (hasLinked) {
      setErrorMsg(
        `Remova primeiro os colaboradores ou turnos vinculados à função "${role.name}".`,
      );
      return;
    }
    setErrorMsg(null);
    await removeRole(storageMode, role.id);
  };

  const sectorMap = new Map(sectors.map((s) => [s.id, s]));

  return (
    <div className="space-y-8 max-w-6xl">
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-semibold text-slate-900">Setores e Funções</h2>
        <p className="text-sm text-slate-500 mt-1">
          Organize os departamentos do estabelecimento e cadastre as funções de cada área.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-600 hover:text-red-800"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Coluna 1: Setores */}
        <section className="space-y-5">
          <form
            onSubmit={handleSaveSector}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingSectorId ? 'Editar Setor' : 'Novo Setor'}
              </h3>
              {editingSectorId && (
                <button
                  type="button"
                  onClick={resetSectorForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-medium text-slate-700">Nome do setor</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={sectorName}
                  onChange={(e) => setSectorName(e.target.value)}
                  placeholder="Ex.: Atendimento & Caixa"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Cor na grade</label>
                <select
                  value={sectorColor}
                  onChange={(e) => setSectorColor(e.target.value as SectorColor)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {COLOR_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Descrição breve</label>
              <input
                type="text"
                maxLength={240}
                value={sectorDesc}
                onChange={(e) => setSectorDesc(e.target.value)}
                placeholder="Atividades principais do setor (opcional)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={savingSector}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {editingSectorId ? 'Atualizar setor' : 'Adicionar setor'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">Setores Cadastrados</h4>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {sectors.length} {sectors.length === 1 ? 'setor' : 'setores'}
              </span>
            </div>

            {sectors.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Nenhum setor cadastrado ainda. Crie o primeiro setor acima.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sectors.map((sec) => {
                  const colorDot =
                    COLOR_OPTIONS.find((c) => c.value === sec.color)?.dotClass || 'bg-slate-600';
                  const secRolesCount = roles.filter((r) => r.sectorId === sec.id).length;
                  const secEmpCount = employees.filter((e) => e.sectorId === sec.id).length;
                  return (
                    <div
                      key={sec.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${colorDot}`} />
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {sec.name}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                          <span>{secRolesCount} funções</span>
                          <span aria-hidden="true">·</span>
                          <span>{secEmpCount} colaboradores</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSectorId(sec.id);
                            setSectorName(sec.name);
                            setSectorColor(sec.color);
                            setSectorDesc(sec.description);
                          }}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                          title="Editar setor"
                          aria-label="Editar setor"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSector(sec)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50"
                          title="Excluir setor"
                          aria-label="Excluir setor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Coluna 2: Funções */}
        <section className="space-y-5">
          <form
            onSubmit={handleSaveRole}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingRoleId ? 'Editar Função' : 'Nova Função / Cargo'}
              </h3>
              {editingRoleId && (
                <button
                  type="button"
                  onClick={resetRoleForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Nome da função</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="Ex.: Operador de Caixa"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Setor vinculado</label>
                <select
                  required
                  value={roleSectorId || sectors[0]?.id || ''}
                  onChange={(e) => setRoleSectorId(e.target.value)}
                  disabled={sectors.length === 0}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Jornada diária base (min)
                </label>
                <select
                  value={roleDailyMinutes}
                  onChange={(e) => setRoleDailyMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value={504}>504 min (8h24 · EC 141 42h)</option>
                  <option value={480}>480 min (8h00 · EC 141 40h)</option>
                  <option value={360}>360 min (6h00 · Turno reduzido)</option>
                  <option value={440}>440 min (7h20 · Acordo 6x1)</option>
                </select>
              </div>

              <label className="flex items-center gap-2 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={roleSundayRot}
                  onChange={(e) => setRoleSundayRot(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span className="text-xs font-medium text-slate-700">
                  Sujeita a rodízio aos domingos
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingRole || sectors.length === 0}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {editingRoleId ? 'Atualizar função' : 'Adicionar função'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">Funções Cadastradas</h4>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {roles.length} {roles.length === 1 ? 'função' : 'funções'}
              </span>
            </div>

            {roles.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Nenhuma função cadastrada. Cadastre um setor e adicione as funções da equipe.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {roles.map((r) => {
                  const sec = sectorMap.get(r.sectorId);
                  const empCount = employees.filter((e) => e.roleId === r.id).length;
                  return (
                    <div
                      key={r.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">{r.name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{sec?.name || 'Setor'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {Math.floor(r.dailyHoursMinutes / 60)}h
                            {String(r.dailyHoursMinutes % 60).padStart(2, '0')}/dia
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{empCount} colab.</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoleId(r.id);
                            setRoleName(r.name);
                            setRoleSectorId(r.sectorId);
                            setRoleDailyMinutes(r.dailyHoursMinutes);
                            setRoleSundayRot(r.requiresSundayRotation);
                          }}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                          title="Editar função"
                          aria-label="Editar função"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRole(r)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50"
                          title="Excluir função"
                          aria-label="Excluir função"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
