import React, { useEffect, useState } from 'react';
import { Check, Clock, Save } from 'lucide-react';
import { Establishment, LaborRegime, OperatingDay } from '../types';
import { saveEstablishment, StorageMode } from '../utils/dataStore';
import {
  parseOperatingDays,
  REGIME_META,
  serializeOperatingDays,
  WEEKDAY_NAMES_FULL,
} from '../utils/scheduleEngine';

interface Props {
  uid: string;
  storageMode: StorageMode;
  establishment: Establishment | null;
}

const DEFAULT_OPERATING_DAYS: OperatingDay[] = [
  { weekday: 0, isOpen: false, openTime: '08:00', closeTime: '14:00' },
  { weekday: 1, isOpen: true, openTime: '08:00', closeTime: '20:00' },
  { weekday: 2, isOpen: true, openTime: '08:00', closeTime: '20:00' },
  { weekday: 3, isOpen: true, openTime: '08:00', closeTime: '20:00' },
  { weekday: 4, isOpen: true, openTime: '08:00', closeTime: '20:00' },
  { weekday: 5, isOpen: true, openTime: '08:00', closeTime: '20:00' },
  { weekday: 6, isOpen: true, openTime: '08:00', closeTime: '18:00' },
];

export const EstablishmentView: React.FC<Props> = ({ uid, storageMode, establishment }) => {
  const [name, setName] = useState('');
  const [segment, setSegment] = useState('Comércio e Serviços');
  const [regime, setRegime] = useState<LaborRegime>('ec141_42h');
  const [preferConsecutiveRest, setPreferConsecutiveRest] = useState(true);
  const [allowSundayWork, setAllowSundayWork] = useState(true);
  const [breakMinutesDefault, setBreakMinutesDefault] = useState(60);
  const [operatingDays, setOperatingDays] = useState<OperatingDay[]>(DEFAULT_OPERATING_DAYS);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (establishment) {
      setName(establishment.name);
      setSegment(establishment.segment);
      setRegime(establishment.regime);
      setPreferConsecutiveRest(establishment.preferConsecutiveRest);
      setAllowSundayWork(establishment.allowSundayWork);
      setBreakMinutesDefault(establishment.breakMinutesDefault);
      setOperatingDays(parseOperatingDays(establishment.operatingDays));
    }
  }, [establishment]);

  const handleDayChange = (
    weekday: number,
    patch: Partial<Pick<OperatingDay, 'isOpen' | 'openTime' | 'closeTime'>>,
  ) => {
    setOperatingDays((prev) =>
      prev.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)),
    );
  };

  const applyWeekdayHoursToAll = () => {
    const mon = operatingDays.find((d) => d.weekday === 1);
    if (!mon) return;
    setOperatingDays((prev) =>
      prev.map((d) =>
        d.weekday >= 1 && d.weekday <= 5
          ? { ...d, isOpen: mon.isOpen, openTime: mon.openTime, closeTime: mon.closeTime }
          : d,
      ),
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || segment.trim().length < 2) return;
    setSaving(true);
    setSavedNotice(false);

    const payload = {
      name: name.trim().slice(0, 120),
      segment: segment.trim().slice(0, 80),
      regime,
      preferConsecutiveRest,
      allowSundayWork,
      breakMinutesDefault: Math.max(0, Math.min(180, Math.round(breakMinutesDefault))),
      operatingDays: serializeOperatingDays(operatingDays),
    };

    try {
      await saveEstablishment(storageMode, uid, establishment?.id || null, payload);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const regimeInfo = REGIME_META[regime];

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Dados e Horário do Estabelecimento
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Configure o funcionamento semanal e o enquadramento trabalhista padrão para geração automática das escalas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <Check className="w-4 h-4" />
              Alterações salvas
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar configurações'}
          </button>
        </div>
      </div>

      {/* Dados Gerais e Regime */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="text-base font-semibold text-slate-900">
            Identificação e Parâmetros Gerais
          </h3>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="est-name">
              Nome do estabelecimento
            </label>
            <input
              id="est-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Empório Central, Clínica Vida, Loja Matriz"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="est-segment">
                Segmento de atuação
              </label>
              <input
                id="est-segment"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                placeholder="Ex.: Comércio, Saúde, Gastronomia"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="est-break">
                Intervalo intrajornada padrão (min)
              </label>
              <input
                id="est-break"
                type="number"
                min={0}
                max={180}
                value={breakMinutesDefault}
                onChange={(e) => setBreakMinutesDefault(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="pt-2 space-y-3 border-t border-slate-100">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={preferConsecutiveRest}
                onChange={(e) => setPreferConsecutiveRest(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">
                  Priorizar duas folgas consecutivas na escala 5x2
                </span>
                <span className="block text-xs text-slate-500">
                  Agrupa os dias de trabalho para conceder folgas seguidas sempre que a cobertura dos turnos permitir.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={allowSundayWork}
                onChange={(e) => setAllowSundayWork(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">
                  Permitir operação aos domingos com escala de revezamento
                </span>
                <span className="block text-xs text-slate-500">
                  Aplica rodízio automático e cumpre o Art. 386 da CLT (folga dominical quinzenal obrigatória para mulheres).
                </span>
              </div>
            </label>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">
            Regime Legal Aplicado (EC 141/2026 & CLT)
          </h3>

          <div className="space-y-2.5">
            {(Object.keys(REGIME_META) as LaborRegime[]).map((key) => {
              const item = REGIME_META[key];
              const active = regime === key;
              return (
                <label
                  key={key}
                  className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/40'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="labor-regime"
                    value={key}
                    checked={active}
                    onChange={() => setRegime(key)}
                    className="mt-1 h-4 w-4 text-blue-700 border-slate-300 focus:ring-blue-600"
                  />
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-600 leading-relaxed">
                      {item.description}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
            <span>Teto: {regimeInfo.weeklyHours}h/semana</span>
            <span aria-hidden="true">·</span>
            <span>Divisor folha: {regimeInfo.divisor}</span>
            <span aria-hidden="true">·</span>
            <span>Folgas mín./semana: {regimeInfo.requiredRestPerWeek}</span>
          </div>
        </section>
      </div>

      {/* Horário de Funcionamento Semanal */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-slate-500 shrink-0" />
            <h3 className="text-base font-semibold text-slate-900">
              Horário de Funcionamento por Dia da Semana
            </h3>
          </div>
          <button
            type="button"
            onClick={applyWeekdayHoursToAll}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 hover:underline min-h-[36px] inline-flex items-center"
          >
            Replicar horário de Segunda para Seg–Sex
          </button>
        </div>

        {/* Cartões Mobile */}
        <div className="md:hidden divide-y divide-slate-100">
          {operatingDays.map((day) => (
            <div key={day.weekday} className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {WEEKDAY_NAMES_FULL[day.weekday]}
                  </div>
                  <div className="text-xs text-slate-500">
                    {!day.isOpen
                      ? 'Folga automática para toda a equipe'
                      : day.weekday === 0 && !allowSundayWork
                        ? 'Domingo bloqueado nas configurações'
                        : 'Turnos habilitados'}
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 min-h-[44px] px-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={day.isOpen}
                    onChange={(e) => handleDayChange(day.weekday, { isOpen: e.target.checked })}
                    className="h-5 w-5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span
                    className={`text-xs font-medium ${
                      day.isOpen ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {day.isOpen ? 'Aberto' : 'Fechado'}
                  </span>
                </label>
              </div>

              {day.isOpen && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-500">
                      Abertura
                    </label>
                    <input
                      type="time"
                      value={day.openTime}
                      onChange={(e) => handleDayChange(day.weekday, { openTime: e.target.value })}
                      className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-500">
                      Fechamento
                    </label>
                    <input
                      type="time"
                      value={day.closeTime}
                      onChange={(e) => handleDayChange(day.weekday, { closeTime: e.target.value })}
                      className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Dia da Semana</th>
                <th className="py-3 px-4">Funcionamento</th>
                <th className="py-3 px-4">Abertura</th>
                <th className="py-3 px-4">Fechamento</th>
                <th className="py-3 px-6 text-right">Regra na Escala</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {operatingDays.map((day) => (
                <tr key={day.weekday} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-6 font-medium text-slate-900">
                    {WEEKDAY_NAMES_FULL[day.weekday]}
                  </td>
                  <td className="py-3 px-4">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={day.isOpen}
                        onChange={(e) => handleDayChange(day.weekday, { isOpen: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <span className={day.isOpen ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        {day.isOpen ? 'Aberto' : 'Fechado'}
                      </span>
                    </label>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="time"
                      disabled={!day.isOpen}
                      value={day.openTime}
                      onChange={(e) => handleDayChange(day.weekday, { openTime: e.target.value })}
                      className="px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="time"
                      disabled={!day.isOpen}
                      value={day.closeTime}
                      onChange={(e) => handleDayChange(day.weekday, { closeTime: e.target.value })}
                      className="px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </td>
                  <td className="py-3 px-6 text-right text-xs text-slate-500">
                    {!day.isOpen
                      ? 'Folga automática para toda a equipe'
                      : day.weekday === 0 && !allowSundayWork
                        ? 'Domingo bloqueado nas configurações'
                        : 'Turnos habilitados'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </form>
  );
};
