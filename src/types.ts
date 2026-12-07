export type BloodType = "O+" | "O-" | "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-";
export type AppointmentStatus = "Agendado" | "Concluído" | "Cancelado";

export interface Donor {
  id: string;
  name: string;
  email: string;
  phone: string;
  bloodType: BloodType;
  city: string;
  joinedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  email: string;
  cnpj: string;
  city: string;
  description: string;
  initials: string;
  color: string;
}

export interface Unit {
  id: string;
  name: string;
  address: string;
  phone: string;
  hours: string;
  city: string;
  organizationId: string;
}

export interface Registration {
  id: string;
  donorId: string;
  organizationId: string;
  registeredAt: string;
}

export interface Appointment {
  id: string;
  donorId: string;
  organizationId: string;
  unitId: string;
  date: string;
  time: string;
  status: AppointmentStatus;
}

export interface AppData {
  donors: Donor[];
  organizations: Organization[];
  units: Unit[];
  registrations: Registration[];
  appointments: Appointment[];
  apiBase: string;
}

export type PageId =
  | "overview"
  | "donors"
  | "organizations"
  | "units"
  | "appointments"
  | "reports"
  | "settings";
