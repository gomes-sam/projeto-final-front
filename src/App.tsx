import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowRight, ArrowUpRight, Bell, CalendarDays, Check,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Download,
  Droplet, Ellipsis, ExternalLink, FileText, Heart, HeartHandshake, LayoutDashboard,
  MapPin, Menu, Plus, Search, Settings, ShieldCheck, Stethoscope, Users, X,
} from "lucide-react";
import { initialData, STORAGE_KEY } from "./data";
import type { AppData, Appointment, AppointmentStatus, Donor, PageId } from "./types";

const navigation: { id: PageId; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: "overview", label: "Visão geral", icon: LayoutDashboard, group: "MENU PRINCIPAL" },
  { id: "donors", label: "Doadores", icon: Users, group: "MENU PRINCIPAL" },
  { id: "organizations", label: "Organizações", icon: HeartHandshake, group: "MENU PRINCIPAL" },
  { id: "units", label: "Unidades", icon: MapPin, group: "MENU PRINCIPAL" },
  { id: "appointments", label: "Agendamentos", icon: CalendarDays, group: "GESTÃO" },
  { id: "reports", label: "Relatórios", icon: FileText, group: "GESTÃO" },
  { id: "settings", label: "Configurações", icon: Settings, group: "SISTEMA" },
];

const pageCopy: Record<PageId, { title: string; subtitle: string }> = {
  overview: { title: "Visão geral", subtitle: "Acompanhe o impacto da sua rede de doação." },
  donors: { title: "Doadores", subtitle: "Pessoas incríveis que fazem a diferença todos os dias." },
  organizations: { title: "Organizações", subtitle: "Conheça as ONGs que fazem parte dessa corrente." },
  units: { title: "Unidades", subtitle: "Encontre um local de coleta perto de você." },
  appointments: { title: "Agendamentos", subtitle: "Organize e acompanhe os próximos encontros." },
  reports: { title: "Relatórios", subtitle: "Veja os resultados e o impacto da sua rede." },
  settings: { title: "Configurações", subtitle: "Preferências e conexão com o backend HemoLife." },
};

const bloodTypes = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"] as const;
const monthLabels = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const plural = (count: number, singular: string, pluralForm: string) => `${count} ${count === 1 ? singular : pluralForm}`;
const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
const today = () => {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};
const formatDate = (value: string, options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" }) =>
  new Intl.DateTimeFormat("pt-BR", options).format(new Date(`${value}T12:00:00`));

function readData(): AppData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return initialData;
    const parsed = JSON.parse(saved) as AppData;
    if (!Array.isArray(parsed.donors) || !Array.isArray(parsed.appointments)) return initialData;
    return parsed;
  } catch (error) {
    console.error("Não foi possível ler os dados da demonstração.", error);
    localStorage.removeItem(STORAGE_KEY);
    return initialData;
  }
}

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

interface ApiUser {
  id: number;
  nome: string;
  email: string;
  tipoSanguineo: Donor["bloodType"] | null;
  perfil: "ADMIN" | "DOADOR";
  telefone: string | null;
  cidade: string | null;
}

interface ApiOrganization {
  id: number;
  nome: string;
  email: string;
  cnpj: string;
}

interface ApiUnit {
  id: number;
  nome: string;
  telefone: string;
  endereco: string;
}

interface ApiRegistration {
  id: number;
  usuarioId: number;
  ongId: number;
}

interface ApiAppointment {
  id: number;
  usuarioId: number;
  ongId: number;
  unidadeId: number;
  dataExame: string;
  horario: string;
  status: "AGENDADO" | "CANCELADO" | "CONCLUIDO" | "CONCLUÍDO";
}

type ApiSessionUser = ApiUser;

interface ApiCredentials {
  email: string;
  password: string;
  user: ApiSessionUser;
}

function basicHeader(email: string, password: string) {
  const bytes = new TextEncoder().encode(`${email}:${password}`);
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return `Basic ${btoa(binary)}`;
}

async function apiRequest<T>(path: string, base: string, credentials?: Pick<ApiCredentials, "email" | "password">, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (credentials) headers.set("Authorization", basicHeader(credentials.email, credentials.password));
  const response = await fetch(`${base}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = `A API respondeu com HTTP ${response.status}.`;
    try {
      const error = await response.json() as { mensagem?: string };
      message = error.mensagem ?? message;
    } catch {
      message = response.status === 401 ? "E-mail ou senha inválidos." : message;
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function mapApiData(
  users: ApiUser[],
  organizations: ApiOrganization[],
  units: ApiUnit[],
  registrations: ApiRegistration[],
  appointments: ApiAppointment[],
  apiBase: string,
): AppData {
  const mappedOrganizations = organizations.map((organization, index) => ({
    id: String(organization.id),
    name: organization.nome,
    email: organization.email,
    cnpj: organization.cnpj,
    city: "—",
    description: "Organização parceira da rede HemoLife.",
    initials: initials(organization.nome),
    color: ["rose", "blue", "gold"][index % 3],
  }));
  return {
    apiBase,
    donors: users.filter((user) => user.perfil === "DOADOR").map((user) => ({
      id: String(user.id),
      name: user.nome,
      email: user.email,
      phone: user.telefone ?? "",
      bloodType: user.tipoSanguineo ?? "O+",
      city: user.cidade ?? "—",
      joinedAt: "",
    })),
    organizations: mappedOrganizations,
    units: units.map((unit) => ({
      id: String(unit.id),
      name: unit.nome,
      address: unit.endereco,
      phone: unit.telefone,
      hours: "Consulte o horário de atendimento",
      city: "—",
      organizationId: "shared",
    })),
    registrations: registrations.map((registration) => ({
      id: String(registration.id),
      donorId: String(registration.usuarioId),
      organizationId: String(registration.ongId),
      registeredAt: "",
    })),
    appointments: appointments.map((appointment) => ({
      id: String(appointment.id),
      donorId: String(appointment.usuarioId),
      organizationId: String(appointment.ongId),
      unitId: String(appointment.unidadeId),
      date: appointment.dataExame,
      time: appointment.horario,
      status: appointment.status === "CANCELADO" ? "Cancelado"
        : appointment.status === "CONCLUIDO" || appointment.status === "CONCLUÍDO" ? "Concluído" : "Agendado",
    })),
  };
}

function App() {
  const [data, setData] = useState<AppData>(readData);
  const [session, setSession] = useState<ApiCredentials | null>(null);
  const [page, setPage] = useState<PageId>("overview");
  const [modal, setModal] = useState<"donor" | "appointment" | "registration" | "organization" | "unit" | null>(null);
  const [registrationOrganization, setRegistrationOrganization] = useState("");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState("");
  const [storageError, setStorageError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<"idle" | "checking" | "online" | "offline">("idle");
  const [apiMessage, setApiMessage] = useState("");
  const [apiInput, setApiInput] = useState(data.apiBase || "http://localhost:5000");
  const currentPage = pageCopy[page];

  useEffect(() => {
    try {
      if (session) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setStorageError("");
    } catch (error) {
      console.error("Não foi possível salvar os dados da demonstração.", error);
      setStorageError("Não foi possível salvar no navegador. Verifique o espaço disponível e as permissões de armazenamento.");
    }
  }, [data, session]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const persist = (next: AppData) => setData(next);
  const donorName = (id: string) => data.donors.find((donor) => donor.id === id)?.name ?? "Doador removido";
  const organizationName = (id: string) => data.organizations.find((organization) => organization.id === id)?.name ?? "Organização";
  const unitName = (id: string) => data.units.find((unit) => unit.id === id)?.name ?? "Unidade";
  const upcoming = useMemo(
    () => data.appointments.filter((item) => item.status === "Agendado" && item.date >= today()).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
    [data.appointments],
  );
  const search = query.trim().toLocaleLowerCase("pt-BR");

  async function addDonor(donor: Omit<Donor, "id" | "joinedAt"> & { password: string }) {
    try {
      const { password, ...donorData } = donor;
      if (session) {
        const created = await apiRequest<ApiUser>("/api/usuarios", data.apiBase, session, {
          method: "POST",
          body: JSON.stringify({
            nome: donor.name,
            email: donor.email,
            senha: password,
            tipoSanguineo: donor.bloodType,
            telefone: donor.phone,
            cidade: donor.city,
          }),
        });
        const mapped = mapApiData([created], [], [], [], [], data.apiBase).donors[0];
        persist({ ...data, donors: [mapped, ...data.donors] });
      } else {
        persist({ ...data, donors: [{ ...donorData, id: uid(), joinedAt: today() }, ...data.donors] });
      }
      setModal(null);
      setToast("Doador cadastrado com sucesso.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Não foi possível cadastrar o doador.");
    }
  }

  async function addOrganization(organization: Omit<AppData["organizations"][number], "id" | "initials" | "color"> & { password: string }) {
    try {
      const { password, ...organizationData } = organization;
      if (session) {
        const created = await apiRequest<ApiOrganization>("/api/ongs", data.apiBase, session, {
          method: "POST",
          body: JSON.stringify({
            nome: organization.name,
            email: organization.email,
            senha: password,
            cnpj: organization.cnpj,
          }),
        });
        const mapped = mapApiData([], [created], [], [], [], data.apiBase).organizations[0];
        persist({ ...data, organizations: [...data.organizations, mapped] });
      } else {
        persist({
          ...data,
          organizations: [...data.organizations, {
            ...organizationData,
            id: uid(),
            initials: initials(organization.name),
            color: ["rose", "blue", "gold"][data.organizations.length % 3],
          }],
        });
      }
      setModal(null);
      setToast("Organização cadastrada com sucesso.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Não foi possível cadastrar a organização.");
    }
  }

  async function addUnit(unit: Omit<AppData["units"][number], "id">) {
    try {
      if (session) {
        const created = await apiRequest<ApiUnit>("/api/unidades", data.apiBase, session, {
          method: "POST",
          body: JSON.stringify({ nome: unit.name, telefone: unit.phone, endereco: unit.address }),
        });
        const mapped = mapApiData([], [], [created], [], [], data.apiBase).units[0];
        persist({ ...data, units: [...data.units, mapped] });
      } else {
        persist({ ...data, units: [...data.units, { ...unit, id: uid() }] });
      }
      setModal(null);
      setToast("Unidade cadastrada com sucesso.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Não foi possível cadastrar a unidade.");
    }
  }

  async function addAppointment(appointment: Omit<Appointment, "id" | "status">) {
    try {
      if (session) {
        const created = await apiRequest<ApiAppointment>("/api/exames", data.apiBase, session, {
          method: "POST",
          body: JSON.stringify({
            usuarioId: Number(appointment.donorId),
            ongId: Number(appointment.organizationId),
            unidadeId: Number(appointment.unitId),
            dataExame: appointment.date,
            horario: appointment.time,
          }),
        });
        const mapped = mapApiData([], [], [], [], [created], data.apiBase).appointments[0];
        persist({ ...data, appointments: [mapped, ...data.appointments] });
      } else {
        persist({ ...data, appointments: [{ ...appointment, id: uid(), status: "Agendado" }, ...data.appointments] });
      }
      setModal(null);
      setToast("Agendamento criado com sucesso.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Não foi possível criar o agendamento.");
    }
  }

  async function addRegistration(donorId: string, organizationId: string) {
    if (data.registrations.some((item) => item.donorId === donorId && item.organizationId === organizationId)) {
      setToast("Este doador já está inscrito nesta organização.");
      return;
    }
    try {
      if (session) {
        const created = await apiRequest<ApiRegistration>("/api/inscricoes", data.apiBase, session, {
          method: "POST",
          body: JSON.stringify({ usuarioId: Number(donorId), ongId: Number(organizationId) }),
        });
        persist({ ...data, registrations: [{ id: String(created.id), donorId: String(created.usuarioId), organizationId: String(created.ongId), registeredAt: "" }, ...data.registrations] });
      } else {
        persist({ ...data, registrations: [{ id: uid(), donorId, organizationId, registeredAt: today() }, ...data.registrations] });
      }
      setModal(null);
      setToast("Inscrição realizada com sucesso.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Não foi possível realizar a inscrição.");
    }
  }

  async function cancelAppointment(id: string) {
    try {
      if (session) {
        await apiRequest<ApiAppointment>(`/api/exames/${id}`, data.apiBase, session, { method: "DELETE" });
      }
      persist({ ...data, appointments: data.appointments.map((item) => item.id === id ? { ...item, status: "Cancelado" } : item) });
      setToast("Agendamento cancelado.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Não foi possível cancelar o agendamento.");
    }
  }

  function resetDemo() {
    setSession(null);
    setData(readData());
    setApiInput("http://localhost:5000");
    setApiStatus("idle");
    setApiMessage("");
    setToast("Sessão encerrada. Seus dados locais de demonstração continuam salvos.");
  }

  async function checkBackend(email: string, password: string) {
    const base = apiInput.trim().replace(/\/+$/, "");
    if (!email.trim() || !password) {
      setApiStatus("offline");
      setApiMessage("Informe e-mail e senha de um administrador do backend.");
      return;
    }
    setApiStatus("checking");
    setApiMessage("");
    try {
      const credentials = { email: email.trim(), password };
      const user = await apiRequest<ApiSessionUser>("/api/auth/me", base, credentials, {
        signal: AbortSignal.timeout(6000),
      });
      if (user.perfil !== "ADMIN") throw new Error("Esta área requer uma conta administradora.");
      const [users, organizations, units, registrations, appointments] = await Promise.all([
        apiRequest<ApiUser[]>("/api/usuarios", base, credentials),
        apiRequest<ApiOrganization[]>("/api/ongs", base),
        apiRequest<ApiUnit[]>("/api/unidades", base),
        apiRequest<ApiRegistration[]>("/api/inscricoes", base, credentials),
        apiRequest<ApiAppointment[]>("/api/exames", base, credentials),
      ]);
      const nextData = mapApiData(users, organizations, units, registrations, appointments, base);
      setSession({ ...credentials, user });
      persist(nextData);
      setApiStatus("online");
      setApiMessage(`Conectado como ${user.nome}. Os dados exibidos vêm do banco.`);
      setToast("Banco conectado. Dados carregados da API.");
    } catch (error) {
      console.error("Falha ao conectar e carregar os dados do backend.", error);
      setApiStatus("offline");
      setApiMessage(error instanceof Error ? error.message : "Não foi possível conectar ao backend.");
    }
  }

  function exportReport() {
    const rows = [
      ["Tipo", "Nome", "E-mail", "Cidade", "Detalhe"],
      ...data.donors.map((donor) => ["Doador", donor.name, donor.email, donor.city, donor.bloodType]),
      ...data.appointments.map((item) => ["Agendamento", donorName(item.donorId), "", unitName(item.unitId), `${item.date} ${item.time} — ${item.status}`]),
      ...data.organizations.map((organization) => ["Organização", organization.name, organization.email, organization.city, organization.cnpj]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((field) => `"${field.replace(/"/g, '""')}"`).join(";")).join("\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `hemolife-relatorio-${today()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast("Relatório exportado em CSV.");
  }

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="mobile-backdrop" aria-label="Fechar menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Droplet size={23} fill="currentColor" strokeWidth={1.6} /></div>
          <div className="brand-name">hemo<span>life</span><small>DOAR É CUIDAR</small></div>
          <button className="icon-button mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Fechar menu"><X size={19} /></button>
        </div>
        <div className="workspace-switcher">
          <div className="workspace-avatar">H</div>
          <div className="workspace-copy"><strong>HemoLife</strong><span>Rede de doação</span></div>
          <ChevronDown size={16} className="muted-icon" />
        </div>
        <nav className="side-nav" aria-label="Navegação principal">
          {["MENU PRINCIPAL", "GESTÃO", "SISTEMA"].map((group) => (
            <div className="nav-group" key={group}>
              <span className="nav-caption">{group}</span>
              {navigation.filter((item) => item.group === group).map(({ id, label, icon: Icon }) => (
                <button key={id} className={`nav-link ${page === id ? "nav-link-active" : ""}`} onClick={() => { setPage(id); setSidebarOpen(false); setQuery(""); }}>
                  <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
                  {id === "appointments" && upcoming.length > 0 && <span className="nav-count">{upcoming.length}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={17} /></div>
            <strong>Precisa de ajuda?</strong>
            <p>Estamos aqui para apoiar sua jornada.</p>
            <button onClick={() => { setPage("settings"); setSidebarOpen(false); }}>Central de ajuda <ArrowRight size={14} /></button>
          </div>
          <div className="profile-row">
            <div className="avatar avatar-plum">{session ? initials(session.user.nome) : "MC"}</div>
            <div className="profile-copy"><strong>{session?.user.nome ?? "Mariana Costa"}</strong><span>{session ? "Conta admin conectada" : "Demonstração"}</span></div>
            <Ellipsis size={19} className="muted-icon" />
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setSidebarOpen(true)} aria-label="Abrir menu"><Menu size={20} /></button>
          <div className="breadcrumb"><span>HemoLife</span><ChevronRight size={14} /><strong>{currentPage.title}</strong></div>
          <label className="topbar-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar..." aria-label="Buscar nesta seção" /></label>
          <div className="topbar-actions">
                <div className={`demo-pill ${session ? "connected-pill" : ""}`}><span /> {session ? "Banco conectado" : "Modo demonstração"}</div>
            <button className="icon-button notification-button" aria-label="Notificações" onClick={() => setToast("Você está em dia com as notificações.")}><Bell size={19} /><i /></button>
            <div className="top-avatar">{session ? initials(session.user.nome) : "MC"}</div>
          </div>
        </header>

        <div className="content-wrap">
          {storageError && <div className="storage-warning" role="alert">{storageError}</div>}
          <section className="page-heading">
            <div><p className="eyebrow">{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</p><h1>{currentPage.title}</h1><p className="page-subtitle">{currentPage.subtitle}</p></div>
            {page !== "settings" && <button className="button button-primary heading-action" onClick={() => {
              if (page === "donors") setModal("donor");
              else if (page === "organizations") setModal("organization");
              else if (page === "units") setModal("unit");
              else setModal("appointment");
            }}><Plus size={17} /> {page === "donors" ? "Novo doador" : page === "organizations" ? "Nova organização" : page === "units" ? "Nova unidade" : "Novo agendamento"}</button>}
          </section>

          {page === "overview" && <Overview data={data} upcoming={upcoming} donorName={donorName} unitName={unitName} organizationName={organizationName} onNavigate={setPage} onSchedule={() => setModal("appointment")} />}
          {page === "donors" && <DonorsPage donors={data.donors} search={search} onAdd={() => setModal("donor")} />}
          {page === "organizations" && <OrganizationsPage data={data} search={search} onRegister={(organizationId) => { setRegistrationOrganization(organizationId); setModal("registration"); }} />}
          {page === "units" && <UnitsPage data={data} search={search} />}
          {page === "appointments" && <AppointmentsPage data={data} appointments={data.appointments} search={search} donorName={donorName} unitName={unitName} organizationName={organizationName} onCancel={cancelAppointment} isConnected={Boolean(session)} />}
          {page === "reports" && <ReportsPage data={data} onExport={exportReport} isConnected={Boolean(session)} />}
          {page === "settings" && <SettingsPage apiInput={apiInput} setApiInput={setApiInput} apiStatus={apiStatus} apiMessage={apiMessage} connectedUser={session?.user ?? null} onCheck={checkBackend} onReset={resetDemo} />}
        </div>
        <footer className="page-footer"><span>© {new Date().getFullYear()} HemoLife · Feito com <Heart size={13} fill="currentColor" /> para salvar vidas</span><span>{session ? "Dados conectados ao PostgreSQL" : "Ambiente de demonstração"}</span></footer>
      </main>

      {modal === "donor" && <Modal title="Novo doador" subtitle="Cadastre uma pessoa na rede HemoLife." onClose={() => setModal(null)}><DonorForm onSubmit={addDonor} onCancel={() => setModal(null)} /></Modal>}
      {modal === "organization" && <Modal title="Nova organização" subtitle="Cadastre uma ONG parceira na rede HemoLife." onClose={() => setModal(null)}><OrganizationForm onSubmit={addOrganization} onCancel={() => setModal(null)} /></Modal>}
      {modal === "unit" && <Modal title="Nova unidade" subtitle="Adicione um ponto de coleta ao cadastro." onClose={() => setModal(null)}><UnitForm onSubmit={addUnit} onCancel={() => setModal(null)} /></Modal>}
      {modal === "appointment" && <Modal title="Novo agendamento" subtitle="Escolha o doador, a unidade e o melhor horário." onClose={() => setModal(null)}><AppointmentForm data={data} onSubmit={addAppointment} onCancel={() => setModal(null)} /></Modal>}
      {modal === "registration" && <Modal title="Nova inscrição" subtitle="Conecte um doador à organização escolhida." onClose={() => setModal(null)}><RegistrationForm data={data} initialOrganizationId={registrationOrganization} onSubmit={addRegistration} onCancel={() => setModal(null)} /></Modal>}
      {toast && <div className="toast"><CheckCircle2 size={18} />{toast}<button aria-label="Dispensar" onClick={() => setToast("")}><X size={16} /></button></div>}
    </div>
  );
}

function Overview({ data, upcoming, donorName, unitName, organizationName, onNavigate, onSchedule }: {
  data: AppData;
  upcoming: Appointment[];
  donorName: (id: string) => string;
  unitName: (id: string) => string;
  organizationName: (id: string) => string;
  onNavigate: (page: PageId) => void;
  onSchedule: () => void;
}) {
  const month = new Date().getMonth();
  const year = new Date().getFullYear();
  const completedThisMonth = data.appointments.filter((item) => {
    const date = new Date(`${item.date}T12:00:00`);
    return item.status === "Concluído" && date.getMonth() === month && date.getFullYear() === year;
  }).length;
  const scheduledCount = data.appointments.filter((item) => item.status === "Agendado").length;
  const stats = [
    { label: "Doadores cadastrados", value: data.donors.length, delta: plural(data.registrations.length, "inscrição", "inscrições"), icon: Users, color: "red", trend: "up" },
    { label: "Agendamentos ativos", value: scheduledCount, delta: plural(upcoming.length, "próximo", "próximos"), icon: CalendarDays, color: "blue", trend: "up" },
    { label: "Organizações parceiras", value: data.organizations.length, delta: plural(data.units.length, "unidade", "unidades"), icon: HeartHandshake, color: "purple", trend: "up" },
    { label: "Doações este mês", value: completedThisMonth, delta: "Concluídas", icon: Droplet, color: "gold", trend: "up" },
  ];
  return (
    <>
      <section className="welcome-banner">
        <div className="welcome-content"><span className="banner-kicker"><span /> NOSSA CORRENTE SALVA VIDAS</span><h2>Um gesto simples.<br /><em>Um impacto imenso.</em></h2><p>Cada doação pode salvar até 4 vidas. Vamos continuar fazendo a diferença juntos?</p><button className="button button-light" onClick={onSchedule}>Agendar doação <ArrowRight size={16} /></button></div>
        <div className="banner-art" aria-hidden="true"><div className="art-ring ring-one" /><div className="art-ring ring-two" /><div className="art-heart"><Heart size={96} fill="currentColor" strokeWidth={1.2} /></div><div className="art-plus">+</div><div className="art-dot dot-one" /><div className="art-dot dot-two" /></div>
        <div className="banner-footnote"><ShieldCheck size={14} /> Sua saúde e segurança vêm em primeiro lugar</div>
      </section>

      <section className="stats-grid" aria-label="Indicadores">
        {stats.map(({ label, value, delta, icon: Icon, color, trend }) => <article className="stat-card" key={label}>
          <div className={`stat-icon icon-${color}`}><Icon size={19} /></div><div className="stat-more"><Ellipsis size={17} /></div>
          <p>{label}</p><div className="stat-value">{value.toLocaleString("pt-BR")}</div>
          <div className="stat-foot"><span className={`trend trend-${trend}`}><ArrowUpRight size={13} />{delta}</span><span>dados atuais</span></div>
        </article>)}
      </section>

      <div className="dashboard-grid">
        <section className="panel impact-panel">
          <div className="panel-header"><div><h3>Impacto da rede</h3><p>Agendamentos não cancelados em cada mês</p></div><span className="year-chip">{year}</span></div>
          <ImpactChart appointments={data.appointments} />
          <div className="chart-legend"><span><i className="legend-dot red-dot" />Agendamentos e doações</span><strong>{data.appointments.filter((item) => item.status !== "Cancelado" && item.date.startsWith(String(year))).length} <small>no ano</small></strong></div>
        </section>
        <section className="panel blood-panel">
          <div className="panel-header"><div><h3>Tipos sanguíneos</h3><p>Distribuição de doadores</p></div><button className="round-link" aria-label="Ver doadores" onClick={() => onNavigate("donors")}><ArrowRight size={16} /></button></div>
          <div className="blood-list">{bloodTypes.slice(0, 6).map((type) => {
            const count = data.donors.filter((donor) => donor.bloodType === type).length;
            const percentage = data.donors.length ? Math.round((count / data.donors.length) * 100) : 0;
            return <div className="blood-row" key={type}><span className="blood-type">{type}</span><div className="blood-track"><span style={{ width: `${percentage}%` }} /></div><span className="blood-count">{count}</span></div>;
          })}</div>
          <button className="text-link" onClick={() => onNavigate("donors")}>Ver todos os doadores <ArrowRight size={14} /></button>
        </section>
      </div>

      <section className="panel appointments-panel">
        <div className="panel-header"><div><h3>Próximos agendamentos</h3><p>Não perca a oportunidade de fazer a diferença.</p></div><button className="text-link" onClick={() => onNavigate("appointments")}>Ver todos <ArrowRight size={14} /></button></div>
        {upcoming.length === 0 ? <EmptyState icon={<CalendarDays size={21} />} title="Nenhum agendamento por enquanto" text="Agende uma doação e faça parte dessa corrente." action="Agendar doação" onAction={onSchedule} /> :
          <div className="appointment-list">{upcoming.slice(0, 4).map((item) => <AppointmentRow key={item.id} appointment={item} donor={donorName(item.donorId)} unit={unitName(item.unitId)} organization={organizationName(item.organizationId)} />)}</div>}
      </section>

      <section className="bottom-callout"><div className="callout-icon"><HeartHandshake size={22} /></div><div><strong>Convide alguém para doar</strong><span>Uma conversa pode ser o primeiro passo para salvar uma vida.</span></div><button onClick={() => onNavigate("organizations")}>Conhecer a rede <ArrowRight size={15} /></button></section>
    </>
  );
}

function ImpactChart({ appointments }: { appointments: Appointment[] }) {
  const year = String(new Date().getFullYear());
  const counts = monthLabels.map((_, month) => appointments.filter((item) =>
    item.status !== "Cancelado" && item.date.startsWith(`${year}-${String(month + 1).padStart(2, "0")}`)).length);
  const top = Math.max(4, ...counts);
  const step = Math.ceil(top / 4);
  const max = step * 4;
  const points = counts.map((count, index) => [index * (720 / 11), 152 - (count / max) * 144] as const);
  const line = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const current = points[new Date().getMonth()];
  return <div className="chart-wrap"><div className="chart-y-labels">{[4, 3, 2, 1, 0].map((level) => <span key={level}>{level * step}</span>)}</div><div className="chart-main">
    <div className="chart-gridlines"><i /><i /><i /><i /><i /></div><svg className="chart-svg" viewBox="0 0 720 160" preserveAspectRatio="none" role="img" aria-label="Gráfico de agendamentos por mês">
      <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#e83f5d" stopOpacity=".22" /><stop offset="100%" stopColor="#e83f5d" stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L720 160 L0 160Z`} fill="url(#chartFill)" />
      <path d={line} fill="none" stroke="#dc3453" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={current[0]} cy={current[1]} r="5" fill="#fff" stroke="#dc3453" strokeWidth="3" vectorEffect="non-scaling-stroke" />
    </svg><div className="chart-x-labels">{monthLabels.map((month) => <span key={month}>{month}</span>)}</div>
  </div></div>;
}

function DonorsPage({ donors, search, onAdd }: { donors: Donor[]; search: string; onAdd: () => void }) {
  const [bloodFilter, setBloodFilter] = useState("Todos os tipos");
  const filtered = donors.filter((donor) => `${donor.name} ${donor.email} ${donor.city} ${donor.bloodType}`.toLocaleLowerCase("pt-BR").includes(search) && (bloodFilter === "Todos os tipos" || donor.bloodType === bloodFilter));
  return <section className="panel page-panel">
    <div className="panel-header table-heading"><div><h3>Todos os doadores <span className="subtle-count">{donors.length}</span></h3><p>Gerencie as pessoas cadastradas na rede.</p></div><button className="button button-outline" onClick={onAdd}><Plus size={16} /> Adicionar doador</button></div>
    <div className="table-toolbar"><div className="table-search"><Search size={16} /><span>{search ? "Busca aplicada na barra superior" : "Use a busca no topo para encontrar um doador"}</span></div><label className="filter-select"><Droplet size={15} /><select value={bloodFilter} onChange={(event) => setBloodFilter(event.target.value)}><option>Todos os tipos</option>{bloodTypes.map((type) => <option key={type}>{type}</option>)}</select><ChevronDown size={14} /></label></div>
    <div className="table-scroll"><table><thead><tr><th>DOADOR</th><th>TIPO SANGUÍNEO</th><th>LOCALIZAÇÃO</th><th>CADASTRO</th><th>STATUS</th><th /></tr></thead><tbody>
      {filtered.map((donor, index) => <tr key={donor.id}><td><div className="person-cell"><div className={`avatar avatar-${index % 4}`}>{initials(donor.name)}</div><div><strong>{donor.name}</strong><span>{donor.email}</span></div></div></td><td><span className="blood-badge"><Droplet size={13} />{donor.bloodType}</span></td><td><span className="location-cell"><MapPin size={14} />{donor.city}</span></td><td>{donor.joinedAt ? formatDate(donor.joinedAt, { day: "2-digit", month: "short", year: "numeric" }) : "—"}</td><td><span className="status status-active"><i />Ativo</span></td><td><button className="row-menu" aria-label={`Opções para ${donor.name}`}><Ellipsis size={19} /></button></td></tr>)}
      {filtered.length === 0 && <tr><td colSpan={6}><EmptyState icon={<Users size={20} />} title="Nenhum doador encontrado" text="Tente ajustar sua busca ou cadastre um novo doador." action="Novo doador" onAction={onAdd} /></td></tr>}
    </tbody></table></div>
    <div className="table-footer"><span>Exibindo <strong>{filtered.length}</strong> de <strong>{donors.length}</strong> doadores</span><div><button className="pagination-button" disabled><ChevronLeft size={16} /></button><button className="pagination-number">1</button><button className="pagination-button" disabled><ChevronRight size={16} /></button></div></div>
  </section>;
}

function OrganizationsPage({ data, search, onRegister }: { data: AppData; search: string; onRegister: (organizationId: string) => void }) {
  const organizations = data.organizations.filter((organization) => `${organization.name} ${organization.city} ${organization.description}`.toLocaleLowerCase("pt-BR").includes(search));
  return <>
    <div className="organization-intro"><div className="intro-heart"><Heart size={24} fill="currentColor" /></div><div><strong>Juntos, chegamos mais longe.</strong><span>Faça parte de uma organização e ajude a manter a rede de doação sempre ativa.</span></div><div className="intro-count"><b>{data.organizations.length}</b><span>parceiras</span></div></div>
    <div className="organization-grid">{organizations.map((organization) => {
      const enrolled = data.registrations.filter((registration) => registration.organizationId === organization.id).length;
      const units = data.units.filter((unit) => unit.organizationId === organization.id || unit.organizationId === "shared").length;
      return <article className="organization-card" key={organization.id}><div className="org-card-top"><div className={`org-logo org-${organization.color}`}>{organization.initials}</div><button className="row-menu" aria-label="Mais opções"><Ellipsis size={19} /></button></div><span className="org-tag"><span /> ORGANIZAÇÃO PARCEIRA</span><h3>{organization.name}</h3><p>{organization.description}</p><div className="org-details"><span><MapPin size={14} />{organization.city}</span><span><MapPin size={14} />{units} {units === 1 ? "unidade" : "unidades"}</span></div><div className="org-bottom"><span><Users size={15} />{enrolled} {enrolled === 1 ? "doador" : "doadores"}</span><button className="button button-outline" onClick={() => onRegister(organization.id)}>Inscrever doador <ArrowRight size={14} /></button></div></article>;
    })}{organizations.length === 0 && <EmptyState icon={<HeartHandshake size={22} />} title="Nenhuma organização encontrada" text="Tente pesquisar por outro nome ou cidade." />}</div>
  </>;
}

function UnitsPage({ data, search }: { data: AppData; search: string }) {
  const units = data.units.filter((unit) => `${unit.name} ${unit.address} ${unit.city} ${organizationNameFor(data, unit.organizationId)}`.toLocaleLowerCase("pt-BR").includes(search));
  return <><div className="units-summary"><div className="units-summary-icon"><MapPin size={20} /></div><div><strong>{data.units.length} pontos de coleta</strong><span>Encontre o local mais próximo e reserve seu horário.</span></div><span className="city-chip">São Paulo e região <ChevronDown size={14} /></span></div>
    <div className="unit-grid">{units.map((unit, index) => <article className="unit-card" key={unit.id}><div className="unit-card-head"><div className={`unit-symbol unit-symbol-${index % 3}`}><Stethoscope size={21} /></div><span className="status status-active"><i />Aberta hoje</span></div><span className="unit-organization">{unit.organizationId === "shared" ? "Ponto de coleta" : organizationNameFor(data, unit.organizationId)}</span><h3>{unit.name}</h3><p className="unit-address"><MapPin size={15} />{unit.address}</p><div className="unit-meta"><span><Clock3 size={15} />{unit.hours}</span><span><Activity size={15} />Agendamento disponível</span></div><div className="unit-actions"><a href={`tel:${unit.phone.replace(/[^\d+]/g, "")}`}><ExternalLink size={14} />{unit.phone}</a><button aria-label="Ver detalhes da unidade"><ArrowRight size={17} /></button></div></article>)}
      {units.length === 0 && <EmptyState icon={<MapPin size={22} />} title="Nenhuma unidade encontrada" text="Tente pesquisar por outra cidade ou organização." />}
    </div></>;
}

function organizationNameFor(data: AppData, id: string) {
  return data.organizations.find((organization) => organization.id === id)?.name ?? "HemoLife";
}

function AppointmentsPage({ data, appointments, search, donorName, unitName, organizationName, onCancel, isConnected }: {
  data: AppData;
  appointments: Appointment[];
  search: string;
  donorName: (id: string) => string;
  unitName: (id: string) => string;
  organizationName: (id: string) => string;
  onCancel: (id: string) => void;
  isConnected: boolean;
}) {
  const [filter, setFilter] = useState<"Todos" | AppointmentStatus>("Todos");
  const filtered = appointments.filter((item) => `${donorName(item.donorId)} ${unitName(item.unitId)} ${organizationName(item.organizationId)} ${item.date}`.toLocaleLowerCase("pt-BR").includes(search) && (filter === "Todos" || item.status === filter)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  return <section className="panel page-panel"><div className="panel-header table-heading"><div><h3>Agenda de doações</h3><p>Todos os horários reservados na rede HemoLife.</p></div></div><div className="tabs">{(["Todos", "Agendado", "Concluído", "Cancelado"] as const).map((tab) => <button key={tab} onClick={() => setFilter(tab)} className={filter === tab ? "tab-active" : ""}>{tab}<span>{tab === "Todos" ? appointments.length : appointments.filter((item) => item.status === tab).length}</span></button>)}</div>
    <div className="table-scroll"><table><thead><tr><th>DOADOR</th><th>DATA E HORÁRIO</th><th>UNIDADE</th><th>ORGANIZAÇÃO</th><th>STATUS</th><th>AÇÃO</th></tr></thead><tbody>
      {filtered.map((item, index) => <tr key={item.id}><td><div className="person-cell"><div className={`avatar avatar-${index % 4}`}>{initials(donorName(item.donorId))}</div><div><strong>{donorName(item.donorId)}</strong><span>{data.donors.find((donor) => donor.id === item.donorId)?.email}</span></div></div></td><td><div className="date-cell"><strong>{formatDate(item.date, { day: "2-digit", month: "short", year: "numeric" })}</strong><span><Clock3 size={13} />{item.time}</span></div></td><td>{unitName(item.unitId)}</td><td>{organizationName(item.organizationId)}</td><td><AppointmentStatusBadge status={item.status} /></td><td>{item.status === "Agendado" ? <button className="cancel-action" onClick={() => onCancel(item.id)}>Cancelar</button> : <span className="no-action">—</span>}</td></tr>)}
      {filtered.length === 0 && <tr><td colSpan={6}><EmptyState icon={<CalendarDays size={20} />} title="Nenhum agendamento nesta lista" text="Os agendamentos aparecerão aqui." /></td></tr>}
    </tbody></table></div><div className="table-footer"><span><strong>{filtered.length}</strong> {filtered.length === 1 ? "agendamento" : "agendamentos"}</span><span>{isConnected ? "Dados do banco" : "Dados de demonstração"}</span></div></section>;
}

function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  return <span className={`status ${status === "Agendado" ? "status-active" : status === "Concluído" ? "status-complete" : "status-cancelled"}`}><i />{status}</span>;
}

function ReportsPage({ data, onExport, isConnected }: { data: AppData; onExport: () => void; isConnected: boolean }) {
  const completed = data.appointments.filter((appointment) => appointment.status === "Concluído").length;
  const metrics = [
    { label: "Doadores na rede", value: data.donors.length, note: "Cadastros ativos", icon: Users, color: "red" },
    { label: "Doações realizadas", value: completed, note: "Impacto registrado", icon: Droplet, color: "blue" },
    { label: "Inscrições ativas", value: data.registrations.length, note: "Doador + organização", icon: HeartHandshake, color: "purple" },
  ];
  return <><div className="report-actions"><div><span className="eyebrow">RESUMO DA REDE</span><h2>Uma comunidade que cresce.</h2><p>Os números mostram o cuidado de cada pessoa que faz parte da HemoLife.</p></div><button className="button button-outline" onClick={onExport}><Download size={16} /> Exportar relatório</button></div>
    <div className="report-metrics">{metrics.map(({ label, value, note, icon: Icon, color }) => <article className="report-metric" key={label}><div className={`stat-icon icon-${color}`}><Icon size={19} /></div><span>{label}</span><strong>{value.toLocaleString("pt-BR")}</strong><small>{note}</small></article>)}</div>
    <div className="dashboard-grid report-lower"><section className="panel report-impact"><div className="panel-header"><div><h3>Doações e agendamentos</h3><p>Agendamentos não cancelados em cada mês</p></div><span className="year-chip">{new Date().getFullYear()}</span></div><ImpactChart appointments={data.appointments} /></section><section className="panel report-type"><div className="panel-header"><div><h3>Doadores por tipo sanguíneo</h3><p>Distribuição atual</p></div></div>{bloodTypes.map((type) => {const count = data.donors.filter((donor) => donor.bloodType === type).length; const percent = data.donors.length ? Math.round((count / data.donors.length) * 100) : 0; return <div className="report-blood-row" key={type}><span>{type}</span><div className="blood-track"><i style={{ width: `${Math.max(percent, 4)}%` }} /></div><b>{count}</b><small>{percent}%</small></div>;})}</section></div>
    <div className="privacy-note"><ShieldCheck size={18} /><span><strong>Privacidade em primeiro lugar</strong> {isConnected ? "Os dados deste relatório vieram do backend e são acessíveis conforme as permissões da conta." : "Os dados exibidos são exemplos locais desta demonstração e ficam armazenados somente neste navegador."}</span></div>
  </>;
}

function SettingsPage({ apiInput, setApiInput, apiStatus, apiMessage, connectedUser, onCheck, onReset }: {
  apiInput: string;
  setApiInput: (value: string) => void;
  apiStatus: "idle" | "checking" | "online" | "offline";
  apiMessage: string;
  connectedUser: ApiSessionUser | null;
  onCheck: (email: string, password: string) => void;
  onReset: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  function disconnect() {
    setEmail("");
    setPassword("");
    onReset();
  }
  return <div className="settings-layout">
    <section className="panel settings-card"><div className="settings-icon"><Activity size={20} /></div><div className="settings-copy"><span className="eyebrow">INTEGRAÇÃO</span><h3>Banco de dados HemoLife</h3><p>Conecte com uma conta administradora para carregar doadores, ONGs, unidades, inscrições e agendamentos do PostgreSQL. As credenciais ficam apenas na memória desta sessão do navegador.</p></div>
      <label className="field-label settings-label" htmlFor="api-base">Endereço base da API</label><input className="api-base-input" id="api-base" value={apiInput} onChange={(event) => setApiInput(event.target.value)} placeholder="http://localhost:5000" />
      <div className="form-grid api-login-fields"><Field label="E-mail do administrador"><input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@email.com" /></Field><Field label="Senha"><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Sua senha do backend" /></Field></div>
      <div className="api-input-row"><button className="button button-primary" disabled={apiStatus === "checking" || Boolean(connectedUser)} onClick={() => onCheck(email, password)}>{apiStatus === "checking" ? <span className="spinner" /> : <Activity size={16} />}{apiStatus === "checking" ? "Conectando..." : connectedUser ? "Conectado" : "Conectar ao banco"}</button>{connectedUser && <button className="button button-outline" onClick={disconnect}>Desconectar</button>}</div>
      {apiStatus !== "idle" && apiStatus !== "checking" && <div className={`api-result ${apiStatus}`}><span className="api-indicator" /><div><strong>{apiStatus === "online" ? "Backend conectado" : "Não foi possível conectar"}</strong><span>{apiMessage}</span></div></div>}
      <div className="endpoint-list"><strong>API usada</strong><code>GET /api/auth/me</code><code>GET /api/usuarios</code><code>GET /api/ongs · /api/unidades</code><code>GET /api/inscricoes · /api/exames</code></div>
    </section>
    <section className="panel demo-settings"><div className="settings-icon pale-settings"><ShieldCheck size={20} /></div><span className="eyebrow">{connectedUser ? "BANCO DE DADOS" : "DADOS LOCAIS"}</span><h3>{connectedUser ? "Sessão administrativa" : "Modo demonstração"}</h3><p>{connectedUser ? `Conectado como ${connectedUser.nome}. Os novos cadastros e agendamentos são enviados à API protegida.` : "Sem uma sessão administrativa, o painel usa exemplos locais salvos neste navegador."}</p><div className="demo-status"><span /><strong>{connectedUser ? "API autenticada" : "Demonstração local"}</strong></div>{connectedUser ? <button className="button button-outline reset-button" onClick={disconnect}>Encerrar sessão</button> : <button className="button button-outline reset-button" onClick={disconnect}>Limpar conexão</button>}</section>
    <section className="security-note"><ShieldCheck size={19} /><div><strong>Proteção de acesso</strong><p>Somente doadores autenticados acessam seus próprios dados; operações administrativas exigem perfil ADMIN. Cadastros públicos criam apenas contas de doador.</p></div></section>
  </div>;
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" onClick={onClose} aria-label="Fechar"><X size={19} /></button></div>{children}</section></div>;
}

function DonorForm({ onSubmit, onCancel }: { onSubmit: (donor: Omit<Donor, "id" | "joinedAt"> & { password: string }) => void; onCancel: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", bloodType: "O+" as Donor["bloodType"], city: "" });
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.city.trim() || !form.password) { setError("Preencha todos os campos para continuar."); return; }
    if (new TextEncoder().encode(form.password).length > 72) { setError("A senha deve ter no máximo 72 bytes em UTF-8."); return; }
    onSubmit({ ...form, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), city: form.city.trim() });
  }
  return <form className="modal-form" onSubmit={submit}><div className="form-grid"><Field label="Nome completo"><input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ex.: Ana Silva" /></Field><Field label="E-mail"><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="ana@email.com" /></Field><Field label="Senha"><input type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Crie uma senha" /></Field><Field label="Telefone"><input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="(11) 99999-9999" /></Field><Field label="Tipo sanguíneo"><select value={form.bloodType} onChange={(event) => setForm({ ...form, bloodType: event.target.value as Donor["bloodType"] })}>{bloodTypes.map((type) => <option key={type}>{type}</option>)}</select></Field><Field label="Cidade"><input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} placeholder="Ex.: São Paulo" /></Field></div>{error && <p className="form-error">{error}</p>}<FormActions onCancel={onCancel} submitLabel="Cadastrar doador" /></form>;
}

function OrganizationForm({ onSubmit, onCancel }: {
  onSubmit: (organization: Omit<AppData["organizations"][number], "id" | "initials" | "color"> & { password: string }) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({ name: "", email: "", password: "", cnpj: "" });
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.password || !form.cnpj.trim()) {
      setError("Preencha todos os campos para continuar.");
      return;
    }
    if (new TextEncoder().encode(form.password).length > 72) {
      setError("A senha deve ter no máximo 72 bytes em UTF-8.");
      return;
    }
    onSubmit({
      ...form,
      city: "—",
      description: "Organização parceira da rede HemoLife.",
      name: form.name.trim(),
      email: form.email.trim(),
      cnpj: form.cnpj.trim(),
    });
  }
  return <form className="modal-form" onSubmit={submit}><div className="form-grid"><Field label="Nome da organização"><input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ex.: Instituto Vida" /></Field><Field label="E-mail"><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="contato@instituto.org.br" /></Field><Field label="Senha de acesso"><input type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field><Field label="CNPJ"><input value={form.cnpj} onChange={(event) => setForm({ ...form, cnpj: event.target.value })} placeholder="00.000.000/0000-00" /></Field></div>{error && <p className="form-error">{error}</p>}<FormActions onCancel={onCancel} submitLabel="Cadastrar organização" /></form>;
}

function UnitForm({ onSubmit, onCancel }: {
  onSubmit: (unit: Omit<AppData["units"][number], "id">) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({ name: "", address: "", phone: "" });
  const [error, setError] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.address.trim() || !form.phone.trim()) {
      setError("Preencha todos os campos para continuar.");
      return;
    }
    onSubmit({
      ...form,
      name: form.name.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      hours: "Consulte o horário de atendimento",
      city: "—",
      organizationId: "shared",
    });
  }
  return <form className="modal-form" onSubmit={submit}><div className="form-grid"><Field label="Nome da unidade"><input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ex.: Hemocentro Central" /></Field><Field label="Telefone"><input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="(11) 3000-0000" /></Field><Field label="Endereço"><input value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="Rua, número, bairro e cidade" /></Field></div>{error && <p className="form-error">{error}</p>}<FormActions onCancel={onCancel} submitLabel="Cadastrar unidade" /></form>;
}

function AppointmentForm({ data, onSubmit, onCancel }: { data: AppData; onSubmit: (appointment: Omit<Appointment, "id" | "status">) => void; onCancel: () => void }) {
  const firstOrganization = data.organizations[0]?.id ?? "";
  const [form, setForm] = useState({ donorId: data.donors[0]?.id ?? "", organizationId: firstOrganization, unitId: data.units.find((unit) => unit.organizationId === firstOrganization || unit.organizationId === "shared")?.id ?? "", date: "", time: "09:00" });
  const [error, setError] = useState("");
  const unitsFor = (organizationId: string) => data.units.filter((unit) => unit.organizationId === organizationId || unit.organizationId === "shared");
  const availableUnits = unitsFor(form.organizationId);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.donorId || !form.organizationId || !form.unitId || !form.date || !form.time) { setError("Preencha todos os campos para continuar."); return; }
    if (form.date < today()) { setError("Escolha uma data de hoje ou futura."); return; }
    if (data.appointments.some((item) => item.donorId === form.donorId && item.date === form.date && item.time === form.time && item.status === "Agendado")) { setError("Este doador já tem um agendamento nesta data e horário."); return; }
    onSubmit(form);
  }
  return <form className="modal-form" onSubmit={submit}><div className="form-grid"><Field label="Doador"><select value={form.donorId} onChange={(event) => setForm({ ...form, donorId: event.target.value })}>{data.donors.map((donor) => <option value={donor.id} key={donor.id}>{donor.name} · {donor.bloodType}</option>)}</select></Field><Field label="Organização"><select value={form.organizationId} onChange={(event) => setForm({ ...form, organizationId: event.target.value, unitId: unitsFor(event.target.value)[0]?.id ?? "" })}>{data.organizations.map((organization) => <option value={organization.id} key={organization.id}>{organization.name}</option>)}</select></Field><Field label="Unidade"><select value={form.unitId} onChange={(event) => setForm({ ...form, unitId: event.target.value })}>{availableUnits.map((unit) => <option value={unit.id} key={unit.id}>{unit.name}</option>)}</select></Field><Field label="Data"><input type="date" min={today()} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></Field><Field label="Horário"><input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} /></Field></div>{error && <p className="form-error">{error}</p>}<FormActions onCancel={onCancel} submitLabel="Confirmar agendamento" /></form>;
}

function RegistrationForm({ data, initialOrganizationId, onSubmit, onCancel }: { data: AppData; initialOrganizationId: string; onSubmit: (donorId: string, organizationId: string) => void; onCancel: () => void }) {
  const [donorId, setDonorId] = useState(data.donors[0]?.id ?? "");
  const [organizationId, setOrganizationId] = useState(data.organizations.some((organization) => organization.id === initialOrganizationId) ? initialOrganizationId : data.organizations[0]?.id ?? "");
  return <form className="modal-form" onSubmit={(event) => { event.preventDefault(); if (donorId && organizationId) onSubmit(donorId, organizationId); }}><div className="form-grid"><Field label="Doador"><select value={donorId} onChange={(event) => setDonorId(event.target.value)}>{data.donors.map((donor) => <option key={donor.id} value={donor.id}>{donor.name}</option>)}</select></Field><Field label="Organização"><select value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>{data.organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></Field></div><div className="form-hint"><Heart size={15} /> A inscrição aproxima o doador das campanhas e unidades da organização.</div><FormActions onCancel={onCancel} submitLabel="Confirmar inscrição" /></form>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field-label">{label}{children}</label>;
}

function FormActions({ onCancel, submitLabel }: { onCancel: () => void; submitLabel: string }) {
  return <div className="form-actions"><button type="button" className="button button-outline" onClick={onCancel}>Cancelar</button><button type="submit" className="button button-primary"><Check size={16} />{submitLabel}</button></div>;
}

function AppointmentRow({ appointment, donor, unit, organization }: { appointment: Appointment; donor: string; unit: string; organization: string }) {
  return <div className="appointment-row"><div className="calendar-date"><span>{formatDate(appointment.date, { month: "short" }).replace(".", "").toUpperCase()}</span><strong>{new Date(`${appointment.date}T12:00:00`).getDate()}</strong></div><div className="appointment-person"><div className="avatar avatar-pink">{initials(donor)}</div><div><strong>{donor}</strong><span>{organization}</span></div></div><div className="appointment-location"><MapPin size={14} /><span>{unit}</span></div><span className="appointment-time"><Clock3 size={14} />{appointment.time}</span><AppointmentStatusBadge status={appointment.status} /></div>;
}

function EmptyState({ icon, title, text, action, onAction }: { icon: ReactNode; title: string; text: string; action?: string; onAction?: () => void }) {
  return <div className="empty-state"><div>{icon}</div><strong>{title}</strong><p>{text}</p>{action && onAction && <button className="text-link" onClick={onAction}>{action} <ArrowRight size={14} /></button>}</div>;
}

export default App;
