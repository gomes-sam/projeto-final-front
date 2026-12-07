import type { AppData } from "./types";

const today = new Date();
const toLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const dateOffset = (days: number) => {
  const date = new Date(today);
  date.setDate(date.getDate() + days);
  return toLocalDate(date);
};

export const initialData: AppData = {
  apiBase: "",
  donors: [
    { id: "d-1", name: "Mariana Costa", email: "mariana.costa@email.com", phone: "(11) 98842-1530", bloodType: "O+", city: "São Paulo", joinedAt: dateOffset(-150) },
    { id: "d-2", name: "Lucas Almeida", email: "lucas.almeida@email.com", phone: "(11) 97621-4420", bloodType: "A-", city: "São Paulo", joinedAt: dateOffset(-126) },
    { id: "d-3", name: "Beatriz Souza", email: "bia.souza@email.com", phone: "(11) 99115-8032", bloodType: "O-", city: "Osasco", joinedAt: dateOffset(-98) },
    { id: "d-4", name: "Rafael Martins", email: "rafael.martins@email.com", phone: "(11) 98470-1904", bloodType: "B+", city: "São Paulo", joinedAt: dateOffset(-76) },
    { id: "d-5", name: "Camila Oliveira", email: "camila.oliveira@email.com", phone: "(11) 99930-6201", bloodType: "AB+", city: "Guarulhos", joinedAt: dateOffset(-51) },
    { id: "d-6", name: "Pedro Henrique", email: "pedro.h@email.com", phone: "(11) 98203-5517", bloodType: "A+", city: "São Paulo", joinedAt: dateOffset(-24) },
  ],
  organizations: [
    { id: "o-1", name: "Instituto Vida Plena", email: "contato@vidaplena.org.br", cnpj: "12.345.678/0001-90", city: "São Paulo", description: "Mobilizando pessoas para salvar vidas por meio da doação voluntária.", initials: "VP", color: "rose" },
    { id: "o-2", name: "Rede Sanguínea", email: "acolhimento@redesanguinea.org.br", cnpj: "45.678.901/0001-23", city: "Osasco", description: "Uma rede de cuidado que aproxima doadores de quem mais precisa.", initials: "RS", color: "blue" },
    { id: "o-3", name: "Amigos do Hemocentro", email: "oi@amigosdohemocentro.org.br", cnpj: "78.901.234/0001-56", city: "Guarulhos", description: "Apoiando hemocentros locais e fortalecendo a cultura da doação.", initials: "AH", color: "gold" },
  ],
  units: [
    { id: "u-1", name: "Hemocentro Central", address: "Av. Dr. Enéas Carvalho, 376 · Cerqueira César", phone: "(11) 4573-7800", hours: "Seg–Sex, 7h às 18h", city: "São Paulo", organizationId: "o-1" },
    { id: "u-2", name: "Unidade Vila Mariana", address: "Rua Dona Brígida, 120 · Vila Mariana", phone: "(11) 5084-1122", hours: "Seg–Sáb, 8h às 16h", city: "São Paulo", organizationId: "o-1" },
    { id: "u-3", name: "Posto Osasco", address: "Rua Alice Manholer Piteri, 680 · Centro", phone: "(11) 3683-2100", hours: "Seg–Sex, 8h às 17h", city: "Osasco", organizationId: "o-2" },
    { id: "u-4", name: "Hemocentro Guarulhos", address: "Alameda dos Lírios, 310 · Jardim Flor da Montanha", phone: "(11) 2463-8900", hours: "Seg–Sex, 7h às 17h", city: "Guarulhos", organizationId: "o-3" },
  ],
  registrations: [
    { id: "r-1", donorId: "d-1", organizationId: "o-1", registeredAt: dateOffset(-120) },
    { id: "r-2", donorId: "d-2", organizationId: "o-1", registeredAt: dateOffset(-99) },
    { id: "r-3", donorId: "d-3", organizationId: "o-2", registeredAt: dateOffset(-81) },
    { id: "r-4", donorId: "d-4", organizationId: "o-1", registeredAt: dateOffset(-52) },
    { id: "r-5", donorId: "d-5", organizationId: "o-3", registeredAt: dateOffset(-33) },
    { id: "r-6", donorId: "d-6", organizationId: "o-2", registeredAt: dateOffset(-13) },
  ],
  appointments: [
    { id: "a-1", donorId: "d-1", organizationId: "o-1", unitId: "u-1", date: dateOffset(1), time: "09:30", status: "Agendado" },
    { id: "a-2", donorId: "d-3", organizationId: "o-2", unitId: "u-3", date: dateOffset(2), time: "11:00", status: "Agendado" },
    { id: "a-3", donorId: "d-2", organizationId: "o-1", unitId: "u-2", date: dateOffset(3), time: "14:00", status: "Agendado" },
    { id: "a-4", donorId: "d-5", organizationId: "o-3", unitId: "u-4", date: dateOffset(4), time: "10:30", status: "Agendado" },
    { id: "a-5", donorId: "d-4", organizationId: "o-1", unitId: "u-1", date: dateOffset(-4), time: "08:30", status: "Concluído" },
  ],
};

export const STORAGE_KEY = "hemolife-demo-v1";
