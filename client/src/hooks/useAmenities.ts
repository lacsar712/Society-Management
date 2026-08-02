'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useCallback } from 'react';
import api from '@/lib/api';
import { Amenity, AmenityBooking, AvailabilitySlot, AmenitySchedule, TodayBooking, BookingStatus, RefundPreview } from '@/types';

export interface Pagination {
  current: number;
  pages: number;
  total: number;
  limit: number;
}

export interface ListResponse<T> {
  success: boolean;
  data: T[];
  pagination: Pagination;
}

export interface BookingsResponse extends ListResponse<AmenityBooking> {
  stats?: Record<BookingStatus, number>;
}

export interface AmenityFormData {
  name: string;
  description?: string;
  location: string;
  capacity: number;
  slot_duration_minutes: 30 | 60 | 120;
  open_time: string;
  close_time: string;
  deposit_amount: number;
  usage_fee: number;
  is_active?: boolean;
  blackout_dates?: string[];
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

  const getAmenities = useCallback(async (includeInactive = false): Promise<{ success: boolean; data: Amenity[] }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`/amenities${includeInactive ? '?include_inactive=true' : ''}`);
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

  const getAvailability = useCallback(async (
    amenityId: string,
    date: string
  ): Promise<{ success: boolean; data: { amenity_id: string; booking_date: string; slots: AvailabilitySlot[] } }> => {
    setError(null);
    try {
      const response = await api.get(`/amenities/${amenityId}/availability?date=${date}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch availability';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getSchedule = useCallback(async (
    amenityId: string,
    date: string
  ): Promise<{ success: boolean; data: AmenitySchedule }> => {
    setError(null);
    try {
      const response = await api.get(`/amenities/${amenityId}/schedule?date=${date}`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch schedule';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const getTodayBookings = useCallback(async (): Promise<{ success: boolean; data: TodayBooking[]; meta: { date: string; total: number } }> => {
    setError(null);
    try {
      const response = await api.get('/amenity-bookings/today');
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch today\'s bookings';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const createAmenity = useCallback(async (data: AmenityFormData): Promise<{ success: boolean; data: Amenity; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/amenities', data);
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
    data: Partial<AmenityFormData>
  ): Promise<{ success: boolean; data: Amenity; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.patch(`/amenities/${id}`, data);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to update amenity';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const createBooking = useCallback(async (data: CreateBookingData): Promise<{ success: boolean; data: AmenityBooking; message: string }> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/amenity-bookings', data);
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
    status?: BookingStatus
  ): Promise<ListResponse<AmenityBooking>> => {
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
    filters?: { status?: BookingStatus; amenity_id?: string; date?: string }
  ): Promise<BookingsResponse> => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (filters?.status) params.append('status', filters.status);
      if (filters?.amenity_id) params.append('amenity_id', filters.amenity_id);
      if (filters?.date) params.append('date', filters.date);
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
      const payload: { cancel_reason?: string } = {};
      if (cancelReason && cancelReason.trim()) payload.cancel_reason = cancelReason.trim();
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

  const getRefundPreview = useCallback(async (
    id: string
  ): Promise<{ success: boolean; data: RefundPreview }> => {
    setError(null);
    try {
      const response = await api.get(`/amenity-bookings/${id}/refund-preview`);
      return response.data;
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to fetch refund preview';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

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

  return {
    loading,
    error,
    getAmenities,
    getAmenityById,
    getAvailability,
    getSchedule,
    getTodayBookings,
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
  };
}
