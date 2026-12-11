import React, { useMemo, useState } from 'react';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { Establishment, Role, Sector, Shift } from '../types';
import { removeShift, saveShift, StorageMode } from '../utils/dataStore';
import {
  computeShiftNetMinutes,
  minutesToHoursLabel,
  parseOperatingDays,
  timeToMinutes,
} from '../utils/scheduleEngine';

interface Props {
  uid: string;
  storageMode: StorageMode;
  establishment: Establishment | null;
  sectors: Sector[];
  roles: Role[];
  shifts: Shift[];
}

export const ShiftsView: React.FC<Props> = ({
  uid,
  storageMode,
  establishment,
  sectors,
  roles,
  shifts,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sectorId, setSectorId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('17:24');
  const [breakMinutes, setBreakMinutes] = useState(60);
  const [weekdayCount, setWeekdayCount] = useState(2);
  const [saturdayCount, setSaturdayCount] = useState(2);
  const [sundayCount, setSundayCount] = useState(1);
  const [saving, setSaving] = useState(false);

  const effectiveSectorId = sectorId || sectors[0]?.id || '';
  const availableRoles = useMemo(
    () => roles.filter((r) => r.sectorId === effectiveSectorId),
    [roles, effectiveSectorId],
  );

  const netMinutes = computeShiftNetMinutes(startTime, endTime, breakMinutes);

  const operatingWarning = useMemo(() => {
    if (!establishment) return null;
    const ops = parseOperatingDays(establishment.operatingDays);
    const weekdayOps = ops.filter((o) => o.weekday >= 1 && o.weekday <= 5 && o.isOpen);
    if (weekdayOps.length === 0) return null;
    const sMin = timeToMinutes(startTime);
    const eMin = timeToMinutes(endTime);
    const earliestOpen = Math.min(...weekdayOps.map((o) => timeToMinutes(o.openTime)));
    const latestClose = Math.max(...weekdayOps.map((o) => timeToMinutes(o.closeTime)));
    if (eMin > sMin && (sMin < earliestOpen || eMin > latestClose)) {
      return `Atenção: o turno (${startTime}–${endTime}) excede o horário padrão de funcionamento de seg–sex.`;
    }
    return null;
  }, [establishment, startTime, endTime]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSectorId(sectors[0]?.id || '');
    setRoleId('');
    setStartTime('08:00');
    setEndTime('17:24');
    setBreakMinutes(establishment?.breakMinutesDefault ?? 60);
    setWeekdayCount(2);
    setSaturdayCount(2);
    setSundayCount(1);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || !effectiveSectorId) return;
    setSaving(true);

    const payload = {
      name: name.trim().slice(0, 60),
      sectorId: effectiveSectorId,
      roleId: roleId || '',
      startTime,
      endTime,
      breakMinutes: Math.max(0, Math.min(180, Math.round(breakMinutes))),
      weekdayCount: Math.max(0, Math.min(100, Math.round(weekdayCount))),
      saturdayCount: Math.max(0, Math.min(100, Math.round(saturdayCount))),
      sundayCount: Math.max(0, Math.min(100, Math.round(sundayCount))),
    };

    try {
      await saveShift(storageMode, uid, editingId, payload);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (shift: Shift) => {
    await removeShift(storageMode, shift.id);
  };

  const sectorMap = new Map(sectors.map((s) => [s.id, s]));
  const roleMap = new Map(roles.map((r) => [r.id, r]));

  return (
    <div className="space-y-8 max-w-6xl">
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Turnos e Necessidade de Pessoas por Setor
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Defina os horários de cada turno e quantos colaboradores são necessários em dias úteis, sábados e domingos.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            {editingId ? 'Editar Turno' : 'Cadastrar Novo Turno'}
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
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Nome do turno</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Manhã, Tarde, Noturno"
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
            <label className="block text-xs font-medium text-slate-700">Função exigida</label>
            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              disabled={sectors.length === 0}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="">Qualquer função do setor</option>
              {availableRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">
              Intervalo intrajornada (min)
            </label>
            <input
              type="number"
              min={0}
              max={180}
              value={breakMinutes}
              onChange={(e) => setBreakMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-end">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Entrada</label>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Saída</label>
            <input
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Pessoas (Seg–Sex)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={weekdayCount}
              onChange={(e) => setWeekdayCount(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Pessoas (Sábado)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={saturdayCount}
              onChange={(e) => setSaturdayCount(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">Pessoas (Domingo)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={sundayCount}
              onChange={(e) => setSundayCount(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="text-xs text-slate-600 font-mono tabular-nums pb-2">
            Líquido: <strong className="text-slate-900">{minutesToHoursLabel(netMinutes)}</strong>
          </div>
        </div>

        {operatingWarning && (
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>{operatingWarning}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-slate-500">
            Dica EC 141/2026: na fase de 42h/sem (5x2), uma jornada de 8h24 líquida soma 42h exatas em 5 dias.
          </span>
          <button
            type="submit"
            disabled={saving || sectors.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'Atualizar turno' : 'Adicionar turno'}
          </button>
        </div>
      </form>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Grade de Turnos e Demanda</h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {shifts.length} {shifts.length === 1 ? 'turno cadastrado' : 'turnos cadastrados'}
          </span>
        </div>

        {shifts.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum turno cadastrado ainda. Adicione os turnos acima informando quantas pessoas são necessárias em cada período.
          </div>
        ) : (
          <>
            {/* Lista em cartões para celular */}
            <div className="md:hidden divide-y divide-slate-100">
              {shifts.map((sh) => {
                const sec = sectorMap.get(sh.sectorId);
                const rol = sh.roleId ? roleMap.get(sh.roleId) : undefined;
                const net = computeShiftNetMinutes(sh.startTime, sh.endTime, sh.breakMinutes);
                return (
                  <div key={sh.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {sh.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {sec?.name || 'Setor'} · {rol ? rol.name : 'Qualquer função'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(sh.id);
                            setName(sh.name);
                            setSectorId(sh.sectorId);
                            setRoleId(sh.roleId);
                            setStartTime(sh.startTime);
                            setEndTime(sh.endTime);
                            setBreakMinutes(sh.breakMinutes);
                            setWeekdayCount(sh.weekdayCount);
                            setSaturdayCount(sh.saturdayCount);
                            setSundayCount(sh.sundayCount);
                          }}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                          title="Editar turno"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sh)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50"
                          title="Excluir turno"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-700">
                      <span>
                        {sh.startTime}–{sh.endTime} ({minutesToHoursLabel(net)})
                      </span>
                      <span className="text-slate-300">|</span>
                      <span>Seg–Sex: {sh.weekdayCount}</span>
                      <span>Sáb: {sh.saturdayCount}</span>
                      <span>Dom: {sh.sundayCount}</span>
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
                    <th className="py-3 px-6">Turno</th>
                    <th className="py-3 px-4">Setor / Função</th>
                    <th className="py-3 px-4">Horário</th>
                    <th className="py-3 px-4 text-right">Carga Líquida</th>
                    <th className="py-3 px-4 text-right">Seg–Sex</th>
                    <th className="py-3 px-4 text-right">Sábado</th>
                    <th className="py-3 px-4 text-right">Domingo</th>
                    <th className="py-3 px-6 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {shifts.map((sh) => {
                    const sec = sectorMap.get(sh.sectorId);
                    const rol = sh.roleId ? roleMap.get(sh.roleId) : undefined;
                    const net = computeShiftNetMinutes(sh.startTime, sh.endTime, sh.breakMinutes);
                    return (
                      <tr key={sh.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-6 font-medium text-slate-900">{sh.name}</td>
                        <td className="py-3 px-4 text-slate-600">
                          <span>{sec?.name || 'Setor'}</span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="text-xs text-slate-500">
                            {rol ? rol.name : 'Qualquer função do setor'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-700">
                          {sh.startTime}–{sh.endTime}{' '}
                          <span className="text-xs text-slate-400">({sh.breakMinutes}m int.)</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                          {minutesToHoursLabel(net)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                          {sh.weekdayCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                          {sh.saturdayCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                          {sh.sundayCount}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(sh.id);
                                setName(sh.name);
                                setSectorId(sh.sectorId);
                                setRoleId(sh.roleId);
                                setStartTime(sh.startTime);
                                setEndTime(sh.endTime);
                                setBreakMinutes(sh.breakMinutes);
                                setWeekdayCount(sh.weekdayCount);
                                setSaturdayCount(sh.saturdayCount);
                                setSundayCount(sh.sundayCount);
                              }}
                              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                              title="Editar turno"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(sh)}
                              className="p-2 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50"
                              title="Excluir turno"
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
