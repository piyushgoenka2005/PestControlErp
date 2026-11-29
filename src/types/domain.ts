import type {
  ContractStatus,
  CustomerType,
  PaymentFrequency,
  PropertyType,
  ServiceFrequency,
  TechnicianAvailability,
  UserRole,
  VisitPriority,
  VisitSource,
  VisitStatus,
} from "@prisma/client";

export interface DashboardKPIs {
  selectedDate: string;
  totalActiveCustomers: number;
  scheduledForDate: number;
  completedForDate: number;
  pendingForDate: number;
  cancelledForDate: number;
  upcomingVisitsCount: number;
}

export interface DailyStatusPoint {
  date: string;
  label: string;
  completed: number;
  pending: number;
  cancelled: number;
  total: number;
}

export interface ScheduleVisitRow {
  id: string;
  visitCode: string | null;
  customerId: string;
  customerName: string;
  customerType: CustomerType;
  companyName: string | null;
  siteId: string;
  siteName: string;
  contactNumber: string;
  address: string;
  area: string | null;
  serviceType: string;
  scheduledDate: string;
  originalScheduledDate: string;
  assignedTechnicianId: string | null;
  assignedTechnicianName: string | null;
  status: VisitStatus;
  priority: VisitPriority;
  source: VisitSource;
  reminderScheduled: boolean;
  carriedForwardFromVisitId: string | null;
  completionNotes: string | null;
  adminNotes: string | null;
  updatedAt: string;
}

export interface RecentActivityItem {
  id: string;
  customerName: string;
  companyName: string | null;
  siteName: string;
  serviceType: string;
  status: VisitStatus;
  scheduledDate: string;
  technicianName: string | null;
  updatedAt: string;
}

export interface DashboardData {
  kpis: DashboardKPIs;
  schedule: ScheduleVisitRow[];
  upcomingVisits: ScheduleVisitRow[];
  recentActivity: RecentActivityItem[];
  chartSeries: DailyStatusPoint[];
  filterOptions: {
    areas: string[];
    serviceTypes: string[];
    technicians: { id: string; name: string }[];
  };
}

export type {
  ContractStatus,
  CustomerType,
  PaymentFrequency,
  PropertyType,
  ServiceFrequency,
  TechnicianAvailability,
  UserRole,
  VisitPriority,
  VisitSource,
  VisitStatus,
};
