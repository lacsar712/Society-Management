/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useCallback } from 'react';
import api from '@/lib/api';

// All money values exchanged with the API are integer paise (₹1 = 100 paise)

export interface Amenity {
  _id: string;
  name: string;
  description: string | null;
  location: string;
  capacity: number;
  slot_duration_minutes: number;
  open_time: string;
  close_time: string;
  deposit_amount: number; // paise
  usage_fee: number; // paise
  is_active: boolean;
  blackout_dates: string[]; // "YYYY-MM-DD" list
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface BookingUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  flat_no: string;
}

export interface AmenityBooking {
  _id: string;
  amenity_id: { _id: string; name: string; location: string; slot_duration_minutes?: number } | string;
  user_id: BookingUser | string;
  flat_no: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';
  purpose: string;
  attendee_count: number;
  deposit_amount: number; // paise
  usage_fee: number; // paise
  total_amount: number; // paise
  admin_notes: string | null;
  is_on_blackout?: boolean; // computed by the API on admin list responses
  // Cancellation & refund (integer paise)
  cancelled_at: string | null;
  cancel_reason: string | null;
  refund_deposit_amount: number;
  refund_usage_fee: number;
  penalty_amount: number;
  refund_status: 'not_applicable' | 'pending_refund' | 'refunded' | 'forfeited';
  reviewed_by: { _id: string; name: string; email: string } | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pagination {
  current: number;
  pages: number;
  total: number;
  limit: number;
}

export interface AmenitiesResponse {
  success: boolean;
  data: Amenity[];
}

export interface BookingsResponse {
  success: boolean;
  data: AmenityBooking[];
  pagination: Pagination;
}

export interface AmenityPayload {
  name: string;
  description?: string | null;
  location: string;
  capacity: number;
  slot_duration_minutes: number;
  open_time: string;
  close_time: string;
  deposit_amount: number; // paise
  usage_fee: number; // paise
  is_active?: boolean;
  blackout_dates?: string[];
}

export interface ScheduleOccupied {
  booking_id: string;
  start_time: string;
  end_time: string;
  status: 'pending' | 'approved';
  flat_no: string;
  attendee_count: number;
}

export interface ScheduleSlot {
  start_time: string;
  end_time: string;
  remaining_capacity: number;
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
  occupied: ScheduleOccupied[];
  remaining_capacity_by_slot: ScheduleSlot[];
}

export interface TodayBooking {
  booking_id: string;
  amenity_name: string | null;
  amenity_location: string | null;
  resident_name: string | null;
  flat_no: string;
  start_time: string;
  end_time: string;
  purpose: string;
  attendee_count: number;
}

// Refund outcome preview (integer paise), computed server-side
export interface RefundPreview {
  refund_deposit_amount: number;
  refund_usage_fee: number;
  penalty_amount: number;
  refund_status: 'pending_refund' | 'forfeited';
}

export interface CreateBookingPayload {
  amenity_id: string;
  booking_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  purpose: string;
  attendee_count: number;
}

// Format integer paise as rupees for display, e.g. 50000 -> "₹500.00"
export const formatPaise = (paise: number): string => `₹${(paise / 100).toFixed(2)}`;

// Convert a rupee input string to integer paise; returns null when invalid
export const rupeesToPaise = (value: string): number | null => {
  const rupees = Number(value);
  if (value.trim() === '' || Number.isNaN(rupees) || rupees < 0) return null;
  return Math.round(rupees * 100);
};

export function useAmenities() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getAmenities = useCallback(async (includeInactive = false): Promise<AmenitiesResponse> => {
    setLoading(true);
    setError(null);
    try {
      const params = includeInactive ? '?include_inactive=true' : '';
      const response = await api.get(`/amenities${params}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch amenities';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getAmenityById = useCallback(async (id: string): Promise<{ success: boolean; data: Amenity }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`/amenities/${id}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch amenity';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const createAmenity = useCallback(async (
    payload: AmenityPayload
  ): Promise<{ success: boolean; data: Amenity; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/amenities', payload);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to create amenity';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateAmenity = useCallback(async (
    id: string,
    payload: Partial<AmenityPayload>
  ): Promise<{ success: boolean; data: Amenity; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.patch(`/amenities/${id}`, payload);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to update amenity';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const createBooking = useCallback(async (
    payload: CreateBookingPayload
  ): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/amenity-bookings', payload);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to create booking';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getMyBookings = useCallback(async (
    page = 1,
    limit = 10,
    status?: string
  ): Promise<BookingsResponse> => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (status) params.append('status', status);
      const response = await api.get(`/amenity-bookings/mine?${params}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch bookings';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getAllBookings = useCallback(async (
    page = 1,
    limit = 10,
    filters: { status?: string; amenity_id?: string; date?: string } = {}
  ): Promise<BookingsResponse> => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (filters.status) params.append('status', filters.status);
      if (filters.amenity_id) params.append('amenity_id', filters.amenity_id);
      if (filters.date) params.append('date', filters.date);
      const response = await api.get(`/amenity-bookings?${params}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch bookings';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const reviewBooking = useCallback(async (
    id: string,
    status: 'approved' | 'rejected',
    adminNotes?: string
  ): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const payload: { status: string; admin_notes?: string } = { status };
      if (adminNotes) payload.admin_notes = adminNotes;
      const response = await api.patch(`/amenity-bookings/${id}/review`, payload);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to review booking';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const cancelBooking = useCallback(async (
    id: string,
    cancelReason?: string
  ): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const payload = cancelReason ? { cancel_reason: cancelReason } : {};
      const response = await api.patch(`/amenity-bookings/${id}/cancel`, payload);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to cancel booking';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Refund preview if the booking were cancelled now (no persistence)
  const getRefundPreview = useCallback(async (
    id: string
  ): Promise<{ success: boolean; data: RefundPreview }> => {
    setError(null);
    try {
      const response = await api.get(`/amenity-bookings/${id}/refund-preview`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to compute refund preview';
      setError(message);
      throw new Error(message);
    }
  }, []);

  // Mark a pending refund as paid (manager only)
  const markRefunded = useCallback(async (
    id: string
  ): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post(`/amenity-bookings/${id}/mark-refunded`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to mark refund';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Mark an approved booking as completed (manager/admin)
  const completeBooking = useCallback(async (
    id: string
  ): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.patch(`/amenity-bookings/${id}/complete`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to complete booking';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Day schedule for an amenity (occupancy + remaining capacity per slot)
  const getAmenitySchedule = useCallback(async (
    id: string,
    date: string
  ): Promise<{ success: boolean; data: AmenitySchedule }> => {
    setError(null);
    try {
      const response = await api.get(`/amenities/${id}/schedule?date=${date}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch schedule';
      setError(message);
      throw new Error(message);
    }
  }, []);

  // Today's approved bookings (watchman/manager/admin)
  const getTodayBookings = useCallback(async (): Promise<{
    success: boolean;
    data: TodayBooking[];
    date: string;
  }> => {
    setError(null);
    try {
      const response = await api.get('/amenity-bookings/today');
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || "Failed to fetch today's bookings";
      setError(message);
      throw new Error(message);
    }
  }, []);

  return {
    loading,
    error,
    getAmenities,
    getAmenityById,
    createAmenity,
    updateAmenity,
    createBooking,
    getMyBookings,
    getAllBookings,
    reviewBooking,
    cancelBooking,
    getRefundPreview,
    markRefunded,
    completeBooking,
    getAmenitySchedule,
    getTodayBookings,
  };
}
