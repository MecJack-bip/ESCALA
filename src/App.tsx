import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertCircle,
  BookOpen,
  Building2,
  CalendarDays,
  Clock,
  Layers,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { Employee, Establishment, Role, Schedule, Sector, Shift } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EstablishmentView } from './components/EstablishmentView';
import { SectorsRolesView } from './components/SectorsRolesView';
import { ShiftsView } from './components/ShiftsView';
import { EmployeesView } from './components/EmployeesView';
import { ScheduleWorkspaceView } from './components/ScheduleWorkspaceView';
import { LegalGuideView } from './components/LegalGuideView';
import { readLocalDb, StorageMode, subscribeLocalDb } from './utils/dataStore';
import { seedExampleWorkspace } from './utils/seedData';

type NavTab = 'schedule' | 'establishment' | 'sectors' | 'shifts' | 'employees' | 'legal';

const LOCAL_MODE_PREF_KEY = 'escalalegal_use_local_mode';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'schedule', label: 'Escala Mensal', icon: CalendarDays },
  { id: 'establishment', label: 'Estabelecimento', icon: Building2 },
  { id: 'sectors', label: 'Setores e Funções', icon: Layers },
  { id: 'shifts', label: 'Turnos e Vagas', icon: Clock },
  { id: 'employees', label: 'Colaboradores', icon: Users },
  { id: 'legal', label: 'Guia Legal 5x2', icon: BookOpen },
];

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code === 'auth/popup-blocked') {
    return 'O navegador bloqueou a janela de login do Google. Libere os pop-ups ou clique abaixo para acessar imediatamente no modo local.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'A janela de login foi fechada antes da conclusão. Tente novamente ou use o acesso sem login abaixo.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Este endereço ainda não está autorizado para login Google no Firebase. Clique abaixo para acessar imediatamente no modo local.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Não foi possível conectar aos servidores do Google. Verifique sua internet ou use o acesso local abaixo.';
  }
  return 'Não foi possível concluir o login com o Google neste navegador. Você pode usar o acesso imediato sem login abaixo.';
}

function MainApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [localMode, setLocalMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOCAL_MODE_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activeTab, setActiveTab] = useState<NavTab>('schedule');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [seedingExample, setSeedingExample] = useState(false);

  // Dados do workspace
  const [establishment, setEstablishment] = useState<Establishment | null>(null);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        setAuthError(null);
      }
    });
    return unsub;
  }, []);

  const storageMode: StorageMode = user ? 'cloud' : 'local';
  const activeUid = user ? user.uid : 'local_user';
  const isAuthenticatedOrLocal = Boolean(user) || localMode;

  useEffect(() => {
    if (!authReady || !isAuthenticatedOrLocal) {
      setEstablishment(null);
      setSectors([]);
      setRoles([]);
      setShifts([]);
      setEmployees([]);
      setSchedules([]);
      return;
    }

    if (storageMode === 'local') {
      const syncFromLocal = () => {
        const store = readLocalDb();
        setEstablishment(store.establishment);
        setSectors([...store.sectors].sort((a, b) => a.name.localeCompare(b.name)));
        setRoles([...store.roles].sort((a, b) => a.name.localeCompare(b.name)));
        setShifts([...store.shifts].sort((a, b) => a.startTime.localeCompare(b.startTime)));
        setEmployees([...store.employees].sort((a, b) => a.name.localeCompare(b.name)));
        setSchedules([...store.schedules].sort((a, b) => b.monthKey.localeCompare(a.monthKey)));
      };
      syncFromLocal();
      return subscribeLocalDb(syncFromLocal);
    }

    const uid = activeUid;

    const unsubEst = onSnapshot(
      query(collection(db, 'establishments'), where('ownerId', '==', uid), limit(5)),
      (snap) => {
        if (snap.empty) {
          setEstablishment(null);
        } else {
          const d = snap.docs[0];
          setEstablishment({ id: d.id, ...(d.data() as Omit<Establishment, 'id'>) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'establishments'),
    );

    const unsubSec = onSnapshot(
      query(collection(db, 'sectors'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sector, 'id'>) }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setSectors(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sectors'),
    );

    const unsubRol = onSnapshot(
      query(collection(db, 'roles'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Role, 'id'>) }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setRoles(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'roles'),
    );

    const unsubShi = onSnapshot(
      query(collection(db, 'shifts'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Shift, 'id'>) }));
        list.sort((a, b) => a.startTime.localeCompare(b.startTime));
        setShifts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'shifts'),
    );

    const unsubEmp = onSnapshot(
      query(collection(db, 'employees'), where('ownerId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Employee, 'id'>) }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setEmployees(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'employees'),
    );

    const unsubSch = onSnapshot(
      query(collection(db, 'schedules'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Schedule, 'id'>) }));
        list.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
        setSchedules(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'schedules'),
    );

    return () => {
      unsubEst();
      unsubSec();
      unsubRol();
      unsubShi();
      unsubEmp();
      unsubSch();
    };
  }, [authReady, isAuthenticatedOrLocal, storageMode, activeUid]);

  const handleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      setLocalMode(false);
      localStorage.removeItem(LOCAL_MODE_PREF_KEY);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEnterLocalMode = () => {
    setAuthError(null);
    setLocalMode(true);
    try {
      localStorage.setItem(LOCAL_MODE_PREF_KEY, 'true');
    } catch {
      // ignore storage quota errors
    }
  };

  const handleExitWorkspace = async () => {
    if (user) {
      await signOutUser();
    }
    setLocalMode(false);
    try {
      localStorage.removeItem(LOCAL_MODE_PREF_KEY);
    } catch {
      // ignore
    }
  };

  const handleLoadExample = async () => {
    setSeedingExample(true);
    try {
      await seedExampleWorkspace(activeUid, storageMode);
    } finally {
      setSeedingExample(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Carregando ambiente...</div>
      </div>
    );
  }

  if (!isAuthenticatedOrLocal) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="space-y-2">
            <div className="text-lg font-bold tracking-tight text-slate-900">EscalaLegal</div>
            <h1 className="text-2xl font-semibold text-slate-900 text-balance">
              Gestão de escalas 5x2, turnos e cobertura por setor
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Cadastre colaboradores, funções, horários do estabelecimento e necessidades por turno para gerar escalas mensais alinhadas à EC 141/2026 e à CLT.
            </p>
          </div>

          <div className="border-t border-slate-100 pt-5 space-y-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Validação automática de 2 folgas semanais, 11h interjornada e Art. 386 CLT</span>
            </div>
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Cronograma gradual: 42h/sem (divisor 210) e 40h/sem (divisor 200)</span>
            </div>
          </div>

          {authError && (
            <div className="flex items-start gap-2.5 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={authLoading}
              onClick={handleLogin}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <LogIn className="w-4 h-4" />
              {authLoading ? 'Conectando...' : 'Entrar com conta Google (salvar na nuvem)'}
            </button>

            <button
              type="button"
              onClick={handleEnterLocalMode}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors"
            >
              Acessar agora sem login (salvar neste navegador)
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Escala Mensal';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 shrink-0 bg-slate-900 text-slate-100 border-r border-slate-800">
        <div className="px-6 py-5 border-b border-slate-800">
          <span className="text-lg font-bold tracking-tight text-white">EscalaLegal</span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs text-slate-400 truncate">
            {establishment?.name || 'Estabelecimento não configurado'}
          </div>
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-200 truncate">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={handleExitWorkspace}
                className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 shrink-0"
                title="Sair da conta"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-300 truncate">Modo local (navegador)</span>
                <button
                  type="button"
                  onClick={handleExitWorkspace}
                  className="p-1.5 text-slate-400 hover:text-white rounded-md hover:bg-slate-800 shrink-0"
                  title="Voltar à tela inicial"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={handleLogin}
                className="w-full py-1.5 px-2.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
              >
                {authLoading ? 'Conectando...' : 'Conectar Google (nuvem)'}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 bg-slate-900 text-slate-100 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="text-lg font-bold text-white">EscalaLegal</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-300 truncate">
                {user ? user.email : 'Modo local (navegador)'}
              </span>
              <button
                type="button"
                onClick={handleExitWorkspace}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="font-semibold text-slate-900">EscalaLegal</span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 font-mono tabular-nums">
              {sectors.length} setores · {shifts.length} turnos · {employees.filter((e) => e.active).length} colab.
            </span>
            {activeTab !== 'schedule' && (
              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Ver Escala
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 pb-20 lg:p-8 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {authError && !user && (
            <div className="mb-6 flex items-center justify-between gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="text-amber-700 hover:text-amber-900 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'schedule' && (
            <ScheduleWorkspaceView
              uid={activeUid}
              storageMode={storageMode}
              establishment={establishment}
              sectors={sectors}
              roles={roles}
              shifts={shifts}
              employees={employees}
              schedules={schedules}
              onNavigate={(tab) => setActiveTab(tab)}
              onLoadExample={handleLoadExample}
              seedingExample={seedingExample}
            />
          )}

          {activeTab === 'establishment' && (
            <EstablishmentView
              uid={activeUid}
              storageMode={storageMode}
              establishment={establishment}
            />
          )}

          {activeTab === 'sectors' && (
            <SectorsRolesView
              uid={activeUid}
              storageMode={storageMode}
              sectors={sectors}
              roles={roles}
              shifts={shifts}
              employees={employees}
            />
          )}

          {activeTab === 'shifts' && (
            <ShiftsView
              uid={activeUid}
              storageMode={storageMode}
              establishment={establishment}
              sectors={sectors}
              roles={roles}
              shifts={shifts}
            />
          )}

          {activeTab === 'employees' && (
            <EmployeesView
              uid={activeUid}
              storageMode={storageMode}
              sectors={sectors}
              roles={roles}
              shifts={shifts}
              employees={employees}
            />
          )}

          {activeTab === 'legal' && (
            <LegalGuideView onGoToSchedule={() => setActiveTab('schedule')} />
          )}
        </main>

        {/* Barra de Navegação Inferior para Celular */}
        <nav
          aria-label="Navegação rápida no celular"
          className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 items-center"
        >
          {(
            [
              { id: 'schedule', label: 'Escala', icon: CalendarDays },
              { id: 'establishment', label: 'Empresa', icon: Building2 },
              { id: 'shifts', label: 'Turnos', icon: Clock },
              { id: 'employees', label: 'Equipe', icon: Users },
              { id: 'legal', label: 'Lei 5x2', icon: BookOpen },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-blue-700 font-semibold' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] leading-none">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
