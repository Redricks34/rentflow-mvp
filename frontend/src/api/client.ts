export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'tenant' | 'landlord' | 'admin';
}

export interface Property {
  id: number;
  landlord_id: number;
  title: string;
  description: string;
  property_type: 'apartment' | 'house' | 'studio' | 'commercial';
  city: string;
  address: string;
  area_sqm: number;
  rooms: number;
  price_per_month: number;
  deposit_amount: number;
  is_available: boolean;
}

export interface Payment {
  id: number;
  contract_id: number;
  amount: number;
  due_date: string;
  status: 'scheduled' | 'paid' | 'overdue';
}

export interface LeaseContract {
  id: number;
  booking_id: number;
  contract_number: string;
  deposit_amount: number;
  status: string;
  payments: Payment[];
}

export interface Booking {
  id: number;
  property_id: number;
  tenant_id: number;
  landlord_id: number;
  start_date: string;
  end_date: string;
  monthly_price: number;
  total_amount: number;
  status: 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'completed';
  comment: string;
  contract?: LeaseContract | null;
}

const API_BASE = '';

export async function apiFetch<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Ошибка запроса к серверу');
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
