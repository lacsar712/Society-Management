'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAmenities, useAmenityBookings } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Amenity, AmenityBooking } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { BookingStatusBadge } from '@/components/shared/BookingStatusBadge';
import { RefundStatusBadge } from '@/components/shared/RefundStatusBadge';
import { formatPaiseToRupees } from '@/lib/constants';
import { CheckCircle2, XCircle, RefreshCw, Loader2, CalendarClock, Users, Banknote, CheckCheck } from 'lucide-react';

const residentName = (b: AmenityBooking): string => {
  return typeof b.user_id === 'object' && b.user_id ? (b.user_id as any).name : 'Resident';
};

const amenityName = (b: AmenityBooking): string => {
  return typeof b.amenity_id === 'object' && b.amenity_id ? (b.amenity_id as any).name : 'Amenity';
};

const formatDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
};

export default function AdminBookingsPage() {
  const { toast } = useToast();
  const { getAmenities } = useAmenities();
  const { getAllBookings, reviewBooking, markRefunded, completeBooking } = useAmenityBookings();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [statusFilter, setStatusFilter] = useState<string>('pending');
  const [amenityFilter, setAmenityFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [reviewTarget, setReviewTarget] = useState<AmenityBooking | null>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected'>('approved');
  const [adminNotes, setAdminNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const today = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const fetchAmenities = async () => {
    try {
      const res = await getAmenities(true);
      setAmenities(res.data);
    } catch (_e) { /* ignore */ }
  };

  const fetchBookings = async (p = page) => {
    setLoading(true);
    try {
      const res = await getAllBookings(p, 10, {
        status: statusFilter === 'all' ? undefined : statusFilter,
        amenity_id: amenityFilter === 'all' ? undefined : amenityFilter,
        date: dateFilter || undefined,
      });
      setBookings(res.data);
      setStats(res.stats || {});
      setTotalPages(res.pagination.pages);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAmenities(); /* eslint-disable-next-line */ }, []);
  useEffect(() => { setPage(1); fetchBookings(1); /* eslint-disable-next-line */ }, [statusFilter, amenityFilter, dateFilter]);

  const openReview = (b: AmenityBooking, action: 'approved' | 'rejected') => {
    setReviewTarget(b);
    setReviewAction(action);
    setAdminNotes(b.admin_notes || '');
  };

  const submitReview = async () => {
    if (!reviewTarget) return;
    setSubmitting(true);
    try {
      await reviewBooking(reviewTarget._id, reviewAction, adminNotes.trim() || undefined);
      toast({
        title: reviewAction === 'approved' ? 'Booking approved' : 'Booking rejected',
        description: reviewAction === 'approved'
          ? 'Resident has been notified implicitly via the booking status.'
          : 'The booking has been marked as rejected.',
      });
      setReviewTarget(null);
      fetchBookings(page);
    } catch (e: any) {
      toast({ title: 'Review failed', description: e.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRefunded = async (b: AmenityBooking) => {
    try {
      await markRefunded(b._id);
      toast({ title: 'Refund completed', description: `Refund marked as paid for ${amenityName(b)}.` });
      fetchBookings(page);
    } catch (e: any) {
      toast({ title: 'Action failed', description: e.message, variant: 'destructive' });
    }
  };

  const handleComplete = async (b: AmenityBooking) => {
    try {
      await completeBooking(b._id);
      toast({ title: 'Booking completed', description: `${amenityName(b)} marked as completed.` });
      fetchBookings(page);
    } catch (e: any) {
      toast({ title: 'Action failed', description: e.message, variant: 'destructive' });
    }
  };

  const canBeCompleted = (b: AmenityBooking) => {
    if (b.status !== 'approved') return false;
    // end_time in server's local date must be in the past. We compare using local tz
    // (matches the server's "server-local" check as closely as possible client-side).
    const [y, m, d] = b.booking_date.split('-').map(Number);
    const [eh, em] = b.end_time.split(':').map(Number);
    const end = new Date(y, m - 1, d, eh, em, 0, 0);
    return end.getTime() <= Date.now();
  };

  const statCards = [
    { key: 'pending', label: 'Pending', color: 'text-amber-600' },
    { key: 'approved', label: 'Approved', color: 'text-green-600' },
    { key: 'rejected', label: 'Rejected', color: 'text-red-600' },
    { key: 'cancelled', label: 'Cancelled', color: 'text-slate-600' },
    { key: 'completed', label: 'Completed', color: 'text-blue-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Booking Requests</h1>
          <p className="text-gray-600 mt-1">Review and approve resident amenity reservations.</p>
        </div>
        <Button variant="outline" onClick={() => fetchBookings(page)} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {statCards.map((s) => (
          <Card key={s.key}>
            <CardContent className="py-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">{s.label}</p>
              <p className={`text-2xl font-bold ${s.color}`}>{stats[s.key] ?? 0}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="py-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Amenity</Label>
              <Select value={amenityFilter} onValueChange={setAmenityFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All amenities</SelectItem>
                  {amenities.map((a) => (
                    <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={dateFilter} max={today} onChange={(e) => setDateFilter(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button variant="outline" className="w-full" onClick={() => { setStatusFilter('all'); setAmenityFilter('all'); setDateFilter(''); }}>
                Clear Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : bookings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarClock className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No bookings match your filters</h3>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {bookings.map((b) => (
            <Card key={b._id}>
              <CardContent className="p-5">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-semibold text-gray-900">{amenityName(b)}</h3>
                      <BookingStatusBadge status={b.status} />
                      {b.refund_status && b.refund_status !== 'not_applicable' && (
                        <RefundStatusBadge status={b.refund_status} />
                      )}
                      <span className="text-sm text-gray-500">Flat {b.flat_no} • {residentName(b)}</span>
                      {b.is_on_blackout && (
                        <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">
                          ⚠ Date now blocked
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
                      <span>📅 {formatDate(b.booking_date)}</span>
                      <span>🕒 {b.start_time} – {b.end_time}</span>
                      <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {b.attendee_count}</span>
                      <span>Paid: <strong>{formatPaiseToRupees(b.total_amount)}</strong></span>
                      {b.status === 'cancelled' && (
                        (b.refund_deposit_amount || 0) + (b.refund_usage_fee || 0) > 0 && (
                          <span className="text-green-700">
                            Refund: <strong>{formatPaiseToRupees((b.refund_deposit_amount || 0) + (b.refund_usage_fee || 0))}</strong>
                          </span>
                        )
                      )}
                      {b.status === 'cancelled' && (b.penalty_amount || 0) > 0 && (
                        <span className="text-red-700">
                          Forfeited: <strong>{formatPaiseToRupees(b.penalty_amount || 0)}</strong>
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-700">Purpose: {b.purpose}</p>
                    {b.admin_notes && (
                      <p className="text-sm text-gray-600 italic border-l-2 border-blue-200 pl-3">Note: {b.admin_notes}</p>
                    )}
                    {b.cancel_reason && (
                      <p className="text-sm text-gray-600 italic border-l-2 border-slate-200 pl-3">Cancel reason: {b.cancel_reason}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 justify-end">
                    {b.status === 'pending' && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-green-700 border-green-200 hover:bg-green-50"
                          onClick={() => openReview(b, 'approved')}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-700 border-red-200 hover:bg-red-50"
                          onClick={() => openReview(b, 'rejected')}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          Reject
                        </Button>
                      </>
                    )}
                    {b.status === 'approved' && canBeCompleted(b) && (
                      <Button variant="outline" size="sm" onClick={() => handleComplete(b)}>
                        <CheckCheck className="h-4 w-4 mr-1" />
                        Mark Completed
                      </Button>
                    )}
                    {b.status === 'cancelled' && b.refund_status === 'pending_refund' && (
                      <Button size="sm" onClick={() => handleMarkRefunded(b)}>
                        <Banknote className="h-4 w-4 mr-1" />
                        Mark Refunded
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => { setPage(p => p - 1); fetchBookings(page - 1); }}>
                Previous
              </Button>
              <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => { setPage(p => p + 1); fetchBookings(page + 1); }}>
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Review Dialog */}
      <Dialog open={!!reviewTarget} onOpenChange={(o) => { if (!o && !submitting) setReviewTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewAction === 'approved' ? 'Approve' : 'Reject'} Booking
            </DialogTitle>
            <DialogDescription>
              {reviewTarget && (
                <>
                  {amenityName(reviewTarget)} on {reviewTarget.booking_date} {reviewTarget.start_time}–{reviewTarget.end_time} for Flat {reviewTarget.flat_no}.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="admin_notes">Admin note (optional)</Label>
              <Textarea
                id="admin_notes"
                rows={3}
                maxLength={500}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={reviewAction === 'rejected' ? 'Reason for rejection...' : 'Notes for the resident...'}
              />
            </div>
            {reviewAction === 'approved' && (
              <p className="text-xs text-amber-700 bg-amber-50 rounded p-2">
                If the slot has filled up since this request was submitted, approval will fail with a conflict error.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)} disabled={submitting}>Cancel</Button>
            <Button
              variant={reviewAction === 'approved' ? 'default' : 'destructive'}
              onClick={submitReview}
              disabled={submitting}
            >
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm {reviewAction === 'approved' ? 'Approval' : 'Rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
