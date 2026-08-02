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
  description: string | null;
  location: string;
  capacity: number;
  slot_duration_minutes: 30 | 60 | 120;
  open_time: string;
  close_time: string;
  deposit_amount: number;
  usage_fee: number;
  is_active: boolean;
  blackout_dates: string[];
  created_by: User | string;
  created_at: string;
  updated_at: string;
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';

export type RefundStatus = 'not_applicable' | 'pending_refund' | 'refunded' | 'forfeited';

export interface AmenityBooking {
  _id: string;
  amenity_id: Amenity | string;
  user_id: User | string;
  flat_no: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  purpose: string;
  attendee_count: number;
  deposit_amount: number;
  usage_fee: number;
  total_amount: number;
  admin_notes: string | null;
  reviewed_by: User | string | null;
  reviewed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  refund_deposit_amount: number;
  refund_usage_fee: number;
  penalty_amount: number;
  refund_status: RefundStatus;
  is_on_blackout?: boolean;
  created_at: string;
  updated_at: string;
}

export interface RefundPreview {
  status: BookingStatus;
  refund_deposit_amount: number;
  refund_usage_fee: number;
  penalty_amount: number;
  refund_status: RefundStatus;
  hours_until_start: number | null;
}

export interface AvailabilitySlot {
  start_time: string;
  end_time: string;
  capacity: number;
  booked: number;
  remaining: number;
}

export interface ScheduleOccupiedSegment {
  booking_id: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  flat_no: string;
  attendee_count: number;
}

export interface AmenitySchedule {
  amenity_id: string;
  booking_date: string;
  name: string;
  open_time: string;
  close_time: string;
  slot_duration_minutes: number;
  capacity: number;
  is_active: boolean;
  blackout: boolean;
  occupied: ScheduleOccupiedSegment[];
  remaining_capacity_by_slot: AvailabilitySlot[];
}

export interface TodayBooking {
  booking_id: string;
  amenity_name: string;
  location: string | null;
  flat_no: string;
  resident_name: string;
  start_time: string;
  end_time: string;
  purpose: string;
  attendee_count: number;
  booking_date: string;
}
