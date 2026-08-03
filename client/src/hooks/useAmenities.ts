/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useCallback } from 'react';
import api from '@/lib/api';
import { Amenity, AmenityBooking, AmenitySchedule, BookingStatus, RefundPreview } from '@/types';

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

export interface AmenityResponse {
  success: boolean;
  data: Amenity;
  message?: string;
}

export interface BookingsResponse {
  success: boolean;
  data: AmenityBooking[];
  pagination: Pagination;
}

export interface AdminBookingsResponse extends BookingsResponse {
  stats: Record<BookingStatus, number>;
}

export interface CreateAmenityData {
  name: string;
  description?: string;
  location: string;
  capacity: number;
  slot_duration_minutes: 30 | 60 | 120;
  open_time: string;
  close_time: string;
  deposit_amount: number; // paise
  usage_fee: number; // paise
  is_active?: boolean;
  blackout_dates?: string[];
}

export type UpdateAmenityData = Partial<CreateAmenityData>;

export interface ScheduleResponse {
  success: boolean;
  data: AmenitySchedule;
}

export interface CreateBookingData {
  amenity_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  purpose: string;
  attendee_count: number;
}

export function useAmenities() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleError = (err: any, fallback: string) => {
    const message = err.response?.data?.message || fallback;
    setError(message);
    throw new Error(message);
  };

  const getAmenities = useCallback(async (includeInactive = false): Promise<AmenitiesResponse> => {
    setLoading(true); setError(null);
    try {
      const url = includeInactive ? '/amenities?include_inactive=true' : '/amenities';
      const response = await api.get(url);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to fetch amenities');
    } finally {
      setLoading(false);
    }
  }, []);

  const getAmenityById = useCallback(async (id: string): Promise<AmenityResponse> => {
    setLoading(true); setError(null);
    try {
      const response = await api.get(`/amenities/${id}`);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to fetch amenity');
    } finally {
      setLoading(false);
    }
  }, []);

  const createAmenity = useCallback(async (data: CreateAmenityData): Promise<AmenityResponse> => {
    setLoading(true); setError(null);
    try {
      const response = await api.post('/amenities', data);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to create amenity');
    } finally {
      setLoading(false);
    }
  }, []);

  const updateAmenity = useCallback(async (id: string, data: UpdateAmenityData): Promise<AmenityResponse> => {
    setLoading(true); setError(null);
    try {
      const response = await api.patch(`/amenities/${id}`, data);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to update amenity');
    } finally {
      setLoading(false);
    }
  }, []);

  const getAmenitySchedule = useCallback(async (id: string, date: string): Promise<ScheduleResponse> => {
    setLoading(true); setError(null);
    try {
      const response = await api.get(`/amenities/${id}/schedule`, { params: { date } });
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to fetch schedule');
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
  };
}

export function useAmenityBookings() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleError = (err: any, fallback: string) => {
    const message = err.response?.data?.message || fallback;
    setError(message);
    throw new Error(message);
  };

  const createBooking = useCallback(async (data: CreateBookingData) => {
    setLoading(true); setError(null);
    try {
      const response = await api.post('/amenity-bookings', data);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to create booking');
    } finally {
      setLoading(false);
    }
  }, []);

  const getMyBookings = useCallback(async (
    page = 1,
    limit = 10,
    status?: string,
    amenityId?: string
  ): Promise<BookingsResponse> => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (status) params.append('status', status);
      if (amenityId) params.append('amenity_id', amenityId);
      const response = await api.get(`/amenity-bookings/mine?${params}`);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to fetch bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  const getAllBookings = useCallback(async (
    page = 1,
    limit = 10,
    filters: { status?: string; amenity_id?: string; date?: string; flat_no?: string } = {}
  ): Promise<AdminBookingsResponse> => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params.append(k, v);
      });
      const response = await api.get(`/amenity-bookings?${params}`);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to fetch bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  const reviewBooking = useCallback(async (
    id: string,
    status: 'approved' | 'rejected',
    adminNotes?: string
  ) => {
    setLoading(true); setError(null);
    try {
      const payload: { status: string; admin_notes?: string } = { status };
      if (adminNotes) payload.admin_notes = adminNotes;
      const response = await api.patch(`/amenity-bookings/${id}/review`, payload);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to review booking');
    } finally {
      setLoading(false);
    }
  }, []);

  const cancelBooking = useCallback(async (id: string, cancelReason?: string) => {
    setLoading(true); setError(null);
    try {
      const payload: { cancel_reason?: string } = {};
      if (cancelReason && cancelReason.trim()) payload.cancel_reason = cancelReason.trim();
      const response = await api.patch(`/amenity-bookings/${id}/cancel`, payload);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to cancel booking');
    } finally {
      setLoading(false);
    }
  }, []);

  const getRefundPreview = useCallback(async (id: string) => {
    setLoading(true); setError(null);
    try {
      const response = await api.get(`/amenity-bookings/${id}/refund-preview`);
      return response.data as { success: boolean; data: RefundPreview };
    } catch (err: any) {
      return handleError(err, 'Failed to load refund preview');
    } finally {
      setLoading(false);
    }
  }, []);

  const markRefunded = useCallback(async (id: string) => {
    setLoading(true); setError(null);
    try {
      const response = await api.post(`/amenity-bookings/${id}/mark-refunded`);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to mark booking as refunded');
    } finally {
      setLoading(false);
    }
  }, []);

  const completeBooking = useCallback(async (id: string) => {
    setLoading(true); setError(null);
    try {
      const response = await api.patch(`/amenity-bookings/${id}/complete`);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to complete booking');
    } finally {
      setLoading(false);
    }
  }, []);

  const getTodayBookings = useCallback(async (
    date?: string,
    status?: BookingStatus
  ): Promise<{ success: boolean; data: AmenityBooking[]; meta?: { date: string; status: string; total: number } }> => {
    setLoading(true); setError(null);
    try {
      const params = new URLSearchParams();
      if (date) params.append('date', date);
      if (status) params.append('status', status);
      const qs = params.toString();
      const response = await api.get(`/amenity-bookings/today${qs ? `?${qs}` : ''}`);
      return response.data;
    } catch (err: any) {
      return handleError(err, 'Failed to fetch today\'s bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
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
