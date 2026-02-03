export interface Customer {
  id: number;
  full_name: string;
  phone: string;
  lat: number;
  lng: number;
  plan_id: number;
  plan_name?: string;
  plan_price?: number;
  custom_price?: number; // The actual price this customer pays
  notes: string;
  installation_date: string;
  subscription_end: string; // ISO Date string for when the sub expires
  is_frozen: boolean; // If true, subscription is paused
}

export interface Plan {
  id: number;
  name: string;
  speed: string;
  price: number;
  currency: string;
  description?: string;
  is_active: number; // 1 or 0
}

export interface Payment {
  id: number;
  customer_id: number;
  full_name?: string;
  amount: number;
  status: 'paid' | 'unpaid';
  payment_date: string;
  currency: string;
}

export interface Expense {
  id: number;
  title: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
}

export interface User {
  username: string;
  token: string;
}

export enum Currency {
  USD = 'USD',
  LBP = 'LBP'
}

export interface DashboardStats {
  totalCustomers: number;
  activeSubscriptions: number;
  monthlyRevenue: number;
  unpaidAmount: number;
  revenueByPlan: { name: string; total: number }[];
}