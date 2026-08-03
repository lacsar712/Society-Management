// User Types
export interface User {
  _id: string;
  name: string;
  email: string;
  phone: string;
  flat_no: string;
  role: 'manager' | 'admin' | 'resident' | 'watchman';
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: User;
}

export interface ApiError {
  success: boolean;
  message: string;
}

// Login/Register form types
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  flat_no: string;
  phone: string;
}

export type ManagerSetupData = RegisterData;

// Maintenance Types
export interface Maintenance {
  _id: string;
  user_id: string;
  flat_no: string;
  month: number;
  year: number;
  amount: number;
  late_fee: number;
  total_amount: number;
  due_date: string;
  paid_date?: string;
  status: 'pending' | 'paid' | 'overdue';
  razorpay_payment_id?: string;
  razorpay_order_id?: string;
  created_at: string;
  updated_at: string;
}

export interface PaymentLog {
  _id: string;
  user_id: string;
  flat_no: string;
  amount: number;
  payment_date: string;
  transaction_id: string;
  month: number;
  year: number;
  created_at: string;
}

// Emergency Types
export interface LiftEmergency {
  _id: string;
  triggered_by: User | string;
  flat_no: string;
  triggered_at: string;
  status: 'active' | 'resolved';
  resolved_by?: User | string;
  resolved_at?: string;
  created_at: string;
  updated_at: string;
}

// Complaint Types
export interface Complaint {
  _id: string;
  user_id: User | string;
  flat_no: string;
  description: string;
  image_url?: string;
  status: 'open' | 'in-progress' | 'resolved';
  admin_notes?: string;
  resolved_by?: User | string;
  created_at: string;
  updated_at: string;
}

// Gate Log Types
export interface GateLog {
  _id: string;
  visitor_name: string;
  flat_no_visiting: string;
  purpose: string;
  in_time: string;
  out_time?: string;
  logged_by: User | string;
  created_at: string;
  updated_at: string;
}

// Asset Types
export interface ServiceLog {
  _id?: string;
  date: string;
  description: string;
  done_by: string;
}

export interface Asset {
  _id: string;
  type: 'lift' | 'water_pump' | 'generator';
  name: string;
  status: 'working' | 'under_maintenance' | 'not_working';
  location?: string | null;
  last_service_date?: string | null;
  services: ServiceLog[];
  createdAt: string;
  updatedAt: string;
}

// Amenity Types
export interface Amenity {
  _id: string;
  name: string;
  description?: string;
  location: string;
  capacity: number;
  slot_duration_minutes: 30 | 60 | 120;
  open_time: string; // HH:mm
  close_time: string; // HH:mm
  deposit_amount: number; // paise
  usage_fee: number; // paise
  is_active: boolean;
  blackout_dates?: string[]; // YYYY-MM-DD
  created_by?: User | string;
  created_at: string;
  updated_at: string;
}

export type BookingStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export type RefundStatus =
  | 'not_applicable'
  | 'pending_refund'
  | 'refunded'
  | 'forfeited';

export interface AmenityBooking {
  _id: string;
  amenity_id: Amenity | string;
  user_id: User | string;
  flat_no: string;
  booking_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  status: BookingStatus;
  purpose: string;
  attendee_count: number;
  deposit_amount: number; // paise
  usage_fee: number; // paise
  total_amount: number; // paise
  admin_notes?: string | null;
  reviewed_by?: User | string | null;
  reviewed_at?: string | null;
  cancelled_at?: string | null;
  cancel_reason?: string | null;
  refund_deposit_amount?: number; // paise
  refund_usage_fee?: number; // paise
  penalty_amount?: number; // paise
  refund_status?: RefundStatus;
  is_on_blackout?: boolean;
  created_at: string;
  updated_at: string;
}

export interface RefundPreview {
  booking_id: string;
  status: BookingStatus;
  booking_date: string;
  start_time: string;
  end_time: string;
  deposit_amount: number; // paise
  usage_fee: number; // paise
  total_amount: number; // paise
  cancellable: boolean;
  eligible: boolean;
  refund_deposit_amount: number; // paise
  refund_usage_fee: number; // paise
  penalty_amount: number; // paise
  refund_status: RefundStatus;
  hours_before_start: number;
  policy_bucket: string;
}

export interface ScheduleOccupiedEntry {
  booking_id: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  flat_no: string;
  attendee_count: number;
  resident_name?: string | null;
}

export interface ScheduleSlot {
  start_time: string;
  end_time: string;
  occupied_count: number;
  remaining_capacity: number;
  is_available: boolean;
}

export interface AmenitySchedule {
  amenity_id: string;
  name: string;
  date: string;
  open_time: string;
  close_time: string;
  slot_duration_minutes: number;
  capacity: number;
  is_active: boolean;
  blackout: boolean;
  blackout_dates: string[];
  occupied: ScheduleOccupiedEntry[];
  remaining_capacity_by_slot: ScheduleSlot[];
}
