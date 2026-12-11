import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  Calculator,
  CheckCircle2,
  Clock,
  Scale,
  Users,
} from 'lucide-react';

interface Props {
  onGoToSchedule: () => void;
}

export const LegalGuideView: React.FC<Props> = ({ onGoToSchedule }) => {
  const [monthlySalary, setMonthlySalary] = useState(2500);
  const [extraHours, setExtraHours] = useState(4);

  const hourly220 = monthlySalary / 220;
  const hourly210 = monthlySalary / 210;
  const hourly200 = monthlySalary / 200;

  const extra210 = hourly210 * 1.5 * extraHours;
  const extra200 = hourly200 * 1.5 * extraHours;

  const fmtBRL = (val: number) =>
    val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <h2 className="text-xl font-semibold text-slate-900 text-balance">
            Guia Fácil da Nova Escala 5x2 e Regras de Domingos para Mulheres
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Resumo prático e em linguagem direta das normas da Emenda Constitucional nº 141/2026,
            Decreto nº 13.173/2026, Portarias do MTE, decisões do STF e artigos da CLT aplicados
            automaticamente pelo gerador de escalas.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToSchedule}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <CalendarCheck className="w-4 h-4" />
          Voltar para a Escala
        </button>
      </div>

      {/* Bloco 1: O que mudou na prática */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Scale className="w-5 h-5 text-blue-700 shrink-0" />
          <h3 className="text-base font-semibold text-slate-900">
            1. O que é a nova escala 5x2 (EC nº 141/2026) em termos simples?
          </h3>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          Com a aprovação da <strong>Emenda Constitucional nº 141/2026</strong>, a regra geral no
          Brasil passou a garantir <strong>2 dias de descanso remunerado por semana</strong>{' '}
          (modelo 5x2: cinco dias de trabalho para dois de folga), encerrando a escala 6x1 como
          padrão automático. A redução da carga horária semanal de 44h para 40h acontece em{' '}
          <strong>duas etapas</strong>, sem que o salário do trabalhador possa ser reduzido.
        </p>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Período / Etapa</th>
                <th className="py-3 px-4">Carga Semanal</th>
                <th className="py-3 px-4">Folgas na Semana</th>
                <th className="py-3 px-4">Jornada Diária Padrão</th>
                <th className="py-3 px-4 text-right">Divisor Folha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 px-4 text-slate-600">Regra antiga (até 15/12/2026)</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-600">44h/semana</td>
                <td className="py-3 px-4 text-slate-600">1 folga (6x1)</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-600">7h20 ou 8h + sáb.</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">220</td>
              </tr>
              <tr className="bg-blue-50/40">
                <td className="py-3 px-4 font-semibold text-slate-900">
                  Fase 1 (16/12/2026 a 15/12/2027)
                </td>
                <td className="py-3 px-4 font-mono tabular-nums font-semibold text-blue-800">
                  42h/semana
                </td>
                <td className="py-3 px-4 font-medium text-slate-900">2 folgas (5x2)</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                  Até 8h24/dia
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                  210
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-slate-900">
                  Fase 2 (A partir de 16/12/2027)
                </td>
                <td className="py-3 px-4 font-mono tabular-nums font-semibold text-emerald-800">
                  40h/semana
                </td>
                <td className="py-3 px-4 font-medium text-slate-900">2 folgas (5x2)</td>
                <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                  8h00/dia
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                  200
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 text-sm text-slate-700">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
            <div className="font-semibold text-slate-900">
              Por que 8h24 por dia na Fase 1 não gera hora extra?
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Na transição para 42h semanais divididas em 5 dias (42 ÷ 5 = 8,4h = 8h24), o{' '}
              <strong>STF</strong> autorizou que as empresas adotem jornadas de até 8h24 diárias sem
              pagar adicional de hora extra pelos 24 minutos extras quando não houver acordo coletivo
              prevendo outro formato.
            </p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
            <div className="font-semibold text-slate-900">
              As 2 folgas precisam ser sempre sábado e domingo?
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>Não necessariamente.</strong> A Constituição determina dois dias de repouso na
              semana, sendo pelo menos um deles <strong>preferencialmente aos domingos</strong>. Em
              comércio, padarias, clínicas e serviços essenciais, os dois dias podem ser fixos ou
              em rodízio (consecutivos ou alternados), desde que respeitem o descanso mínimo semanal.
            </p>
          </div>
        </div>
      </section>

      {/* Bloco 2: Domingos para Mulheres (Art. 386 CLT) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-blue-700 shrink-0" />
          <h3 className="text-base font-semibold text-slate-900">
            2. Como funciona a regra dos domingos para mulheres (Artigo 386 da CLT)?
          </h3>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          Mesmo com a entrada da EC 141/2026, o <strong>Artigo 386 da CLT</strong> continua
          totalmente válido e obrigatório. Ele protege o descanso dominical das trabalhadoras com
          uma regra bem simples de lembrar: <strong>“um domingo sim, um domingo não”</strong>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 border border-slate-200 rounded-lg space-y-2">
            <div className="text-xs font-semibold text-slate-900">O que diz a lei</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              “Havendo trabalho aos domingos, será organizada uma escala de revezamento{' '}
              <strong>quinzenal</strong>, que favoreça o repouso dominical.” Na prática, toda
              colaboradora mulher deve folgar no domingo pelo menos a cada 15 dias.
            </p>
          </div>

          <div className="p-4 border border-slate-200 rounded-lg space-y-2">
            <div className="text-xs font-semibold text-slate-900">Exemplo prático no mês</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Se a colaboradora trabalhou no <strong>1º domingo</strong> do mês, ela{' '}
              <strong>obrigatoriamente</strong> precisa ter o <strong>2º domingo</strong> de folga.
              Ela nunca pode trabalhar em dois domingos seguidos — mesmo que tenha folgado em outro
              dia da semana.
            </p>
          </div>

          <div className="p-4 border border-slate-200 rounded-lg space-y-2">
            <div className="text-xs font-semibold text-slate-900">E se descumprir?</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Se uma colaboradora trabalhar dois domingos consecutivos sem folga dominical
              quinzenal, o domingo irregular deve ser pago <strong>em dobro (100%)</strong>, além de
              gerar risco de multa trabalhista.
            </p>
          </div>
        </div>

        {/* Ilustração visual da quinzena */}
        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Exemplo visual de escala dominical válida vs. irregular (Colaboradora Mulher)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Permitido (Alternância quinzenal)</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums text-center">
                <div className="p-1.5 rounded bg-blue-50 text-blue-900 border border-blue-200">
                  Dom 1: Trab
                </div>
                <div className="p-1.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                  Dom 2: Folga
                </div>
                <div className="p-1.5 rounded bg-blue-50 text-blue-900 border border-blue-200">
                  Dom 3: Trab
                </div>
                <div className="p-1.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200">
                  Dom 4: Folga
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center gap-1.5 font-medium text-red-700">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Proibido (2 domingos seguidos trabalhando)</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums text-center">
                <div className="p-1.5 rounded bg-red-50 text-red-900 border border-red-200">
                  Dom 1: Trab
                </div>
                <div className="p-1.5 rounded bg-red-50 text-red-900 border border-red-200">
                  Dom 2: Trab
                </div>
                <div className="p-1.5 rounded bg-slate-50 text-slate-700 border border-slate-200">
                  Dom 3: Folga
                </div>
                <div className="p-1.5 rounded bg-slate-50 text-slate-700 border border-slate-200">
                  Dom 4: Folga
                </div>
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Nota: Para homens no comércio (Lei 10.101/2000), a exigência mínima tradicional era de
            folga ao menos 1 domingo a cada 3 semanas; porém, o aplicativo prioriza o rodízio justo
            para toda a equipe e trava automaticamente qualquer sequência de 2 domingos para
            mulheres.
          </p>
        </div>
      </section>

      {/* Bloco 3: Outras regras essenciais verificadas pelo sistema */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Clock className="w-5 h-5 text-blue-700 shrink-0" />
          <h3 className="text-base font-semibold text-slate-900">
            3. Outras regras obrigatórias que o gerador de escala protege
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="p-4 border border-slate-200 rounded-lg space-y-1.5">
            <div className="font-semibold text-slate-900">
              Descanso de 11 horas entre um dia e outro (Art. 66 CLT)
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Entre o fim de um expediente e o início do próximo deve existir um intervalo mínimo de{' '}
              <strong>11 horas seguidas</strong>. Exemplo: quem sai às 22h00 da noite não pode
              entrar às 06h30 da manhã seguinte (pois teria apenas 8h30 de descanso). O sistema
              bloqueia automaticamente essa combinação.
            </p>
          </div>

          <div className="p-4 border border-slate-200 rounded-lg space-y-1.5">
            <div className="font-semibold text-slate-900">
              Proibição de trabalhar 7 dias seguidos (OJ 410 do TST)
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Mesmo quando as folgas não são sábado e domingo, o colaborador nunca pode passar mais
              de 6 dias consecutivos trabalhando sem descanso. Na escala 5x2, o padrão ideal é
              trabalhar no máximo 5 dias seguidos antes de descansar.
            </p>
          </div>

          <div className="p-4 border border-slate-200 rounded-lg space-y-1.5">
            <div className="font-semibold text-slate-900">
              Intervalo para refeição e descanso (Art. 71 CLT)
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Jornadas acima de 6 horas exigem intervalo intrajornada de{' '}
              <strong>1h a 2h</strong> (podendo ser reduzido até 30 minutos apenas por acordo ou
              convenção coletiva). Jornadas entre 4h e 6h exigem 15 minutos de pausa. Esse intervalo
              não entra na soma das 42h/40h trabalhadas.
            </p>
          </div>

          <div className="p-4 border border-slate-200 rounded-lg space-y-1.5">
            <div className="font-semibold text-slate-900">
              Irredutibilidade salarial e exceções por acordo coletivo
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Reduzir a carga de 44h para 42h ou 40h <strong>jamais pode diminuir o salário</strong>{' '}
              mensal nem o piso da categoria. Escalas diferentes da 5x2 (como manter 6x1 em setor
              contínuo ou categorias especiais da Portaria MTE 2.141/2026) exigem convenção ou
              acordo coletivo com o sindicato.
            </p>
          </div>
        </div>
      </section>

      {/* Bloco 4: Calculadora Prática do Salário-Hora e Hora Extra */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Calculator className="w-5 h-5 text-blue-700 shrink-0" />
          <h3 className="text-base font-semibold text-slate-900">
            4. Simulador Rápido: Impacto do Novo Divisor (220 → 210 → 200) no Salário-Hora
          </h3>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Como o salário mensal não pode cair, a diminuição das horas semanais muda o{' '}
          <strong>divisor mensal</strong> usado pelo RH. Na prática, cada hora trabalhada (e cada
          hora extra) passa a valer mais. Teste abaixo com qualquer valor de salário:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700" htmlFor="sim-salary">
              Salário mensal bruto (R$)
            </label>
            <input
              id="sim-salary"
              type="number"
              min={500}
              max={100000}
              step={100}
              value={monthlySalary}
              onChange={(e) => setMonthlySalary(Math.max(0, Number(e.target.value)))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700" htmlFor="sim-extra">
              Horas extras no mês (adicional 50%)
            </label>
            <input
              id="sim-extra"
              type="number"
              min={0}
              max={100}
              value={extraHours}
              onChange={(e) => setExtraHours(Math.max(0, Number(e.target.value)))}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 rounded-lg divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-4 space-y-1">
            <div className="text-xs text-slate-500">Regra antiga · Divisor 220 (44h)</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-700">
              {fmtBRL(hourly220)} / hora
            </div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {extraHours}h extras (50%): {fmtBRL(hourly220 * 1.5 * extraHours)}
            </div>
          </div>

          <div className="p-4 space-y-1 bg-blue-50/30">
            <div className="text-xs font-medium text-blue-800">
              Fase 1 (Dez/2026) · Divisor 210 (42h)
            </div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
              {fmtBRL(hourly210)} / hora
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums">
              {extraHours}h extras (50%): {fmtBRL(extra210)}
            </div>
          </div>

          <div className="p-4 space-y-1 bg-emerald-50/30">
            <div className="text-xs font-medium text-emerald-800">
              Fase 2 (Dez/2027) · Divisor 200 (40h)
            </div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
              {fmtBRL(hourly200)} / hora
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums">
              {extraHours}h extras (50%): {fmtBRL(extra200)}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-slate-500 pt-1">
          <BookOpen className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" />
          <span>
            Este guia tem caráter informativo para apoio ao planejamento de escalas. Convenções e
            acordos coletivos da sua categoria podem estabelecer adicionais mais benéficos ou regras
            específicas de compensação.
          </span>
        </div>
      </section>
    </div>
  );
};
