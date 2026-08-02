/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useCallback } from 'react';
import api from '@/lib/api';

// All monetary fields below are integer paise (1 INR = 100 paise).

export interface Amenity {
  _id: string;
  name: string;
  description: string | null;
  location: string;
  capacity: number;
  slot_duration_minutes: 30 | 60 | 120;
  open_time: string; // HH:mm
  close_time: string; // HH:mm
  deposit_amount: number; // paise
  usage_fee: number; // paise
  is_active: boolean;
  blackout_dates: string[]; // YYYY-MM-DD
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'completed';
export type RefundStatus = 'not_applicable' | 'pending_refund' | 'refunded' | 'forfeited';

export interface BookingUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  flat_no: string;
}

export interface AmenityBooking {
  _id: string;
  amenity_id: Amenity | string;
  user_id: BookingUser | string;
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
  admin_notes: string | null;
  reviewed_by: BookingUser | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  is_on_blackout?: boolean; // computed by the API on admin listing
  // Cancellation & refund (paise)
  cancelled_at: string | null;
  cancel_reason: string | null;
  refund_deposit_amount: number;
  refund_usage_fee: number;
  penalty_amount: number;
  refund_status: RefundStatus;
}

export interface RefundPreview {
  cancellable: boolean;
  refund_deposit_amount: number;
  refund_usage_fee: number;
  penalty_amount: number;
  refund_status: RefundStatus;
}

export interface Pagination {
  current: number;
  pages: number;
  total: number;
  limit: number;
}

export interface BookingsResponse {
  success: boolean;
  data: AmenityBooking[];
  pagination: Pagination;
}

export interface AdminBookingsResponse extends BookingsResponse {
  stats: Record<BookingStatus, number>;
}

// Payload for creating/updating an amenity (money already in paise)
export interface AmenityPayload {
  name: string;
  description?: string;
  location: string;
  capacity: number;
  slot_duration_minutes: number;
  open_time: string;
  close_time: string;
  deposit_amount: number; // paise
  usage_fee: number; // paise
  is_active?: boolean;
  blackout_dates?: string[]; // YYYY-MM-DD
}

export interface CreateBookingPayload {
  amenity_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  attendee_count: number;
}

export interface OccupiedSlot {
  booking_id: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  flat_no: string;
  attendee_count: number;
}

export interface RemainingSlot {
  start_time: string;
  end_time: string;
  remaining: number;
}

export interface AmenitySchedule {
  amenity_id: string;
  date: string;
  open_time: string;
  close_time: string;
  slot_duration_minutes: number;
  capacity: number;
  blackout: boolean;
  occupied_slots: OccupiedSlot[];
  remaining_capacity_by_slot: RemainingSlot[];
}

export interface TodayBooking {
  _id: string;
  amenity_name: string | null;
  amenity_location: string | null;
  resident_name: string | null;
  flat_no: string;
  start_time: string;
  end_time: string;
  purpose: string;
  attendee_count: number;
}

export function useAmenities() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ---- Amenities ----

  const getAmenities = useCallback(async (includeInactive = false): Promise<{ success: boolean; data: Amenity[] }> => {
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

  const createAmenity = useCallback(async (payload: AmenityPayload): Promise<{ success: boolean; data: Amenity; message: string }> => {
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

  const updateAmenity = useCallback(async (id: string, payload: Partial<AmenityPayload>): Promise<{ success: boolean; data: Amenity; message: string }> => {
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

  const getAmenitySchedule = useCallback(async (id: string, date: string): Promise<{ success: boolean; data: AmenitySchedule }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`/amenities/${id}/schedule?date=${date}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch schedule';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // ---- Bookings ----

  const createBooking = useCallback(async (payload: CreateBookingPayload): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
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

  const getMyBookings = useCallback(async (page = 1, limit = 10, status?: string): Promise<BookingsResponse> => {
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
  ): Promise<AdminBookingsResponse> => {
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

  const cancelBooking = useCallback(async (id: string, cancelReason?: string): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const payload: { cancel_reason?: string } = {};
      if (cancelReason) payload.cancel_reason = cancelReason;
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

  const getRefundPreview = useCallback(async (id: string): Promise<{ success: boolean; data: RefundPreview }> => {
    setError(null);
    try {
      const response = await api.get(`/amenity-bookings/${id}/refund-preview`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to load refund preview';
      setError(message);
      throw new Error(message);
    }
  }, []);

  const markRefunded = useCallback(async (id: string): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post(`/amenity-bookings/${id}/mark-refunded`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to mark as refunded';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const completeBooking = useCallback(async (id: string): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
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

  const getTodayBookings = useCallback(async (): Promise<{ success: boolean; date: string; data: TodayBooking[] }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/amenity-bookings/today');
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || "Failed to fetch today's bookings";
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    getAmenities,
    getAmenityById,
    createAmenity,
    updateAmenity,
    getAmenitySchedule,
    createBooking,
    getMyBookings,
    getAllBookings,
    reviewBooking,
    cancelBooking,
    getRefundPreview,
    markRefunded,
    completeBooking,
    getTodayBookings,
  };
}
