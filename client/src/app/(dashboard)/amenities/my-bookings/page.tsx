'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAmenityBookings } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { AmenityBooking, RefundPreview } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { CalendarDays, Clock, MapPin, RefreshCw, XCircle, Loader2, Plus, IndianRupee } from 'lucide-react';

const amenityName = (b: AmenityBooking): string => {
  return typeof b.amenity_id === 'object' && b.amenity_id ? (b.amenity_id as any).name : 'Amenity';
};

const amenityLocation = (b: AmenityBooking): string => {
  return typeof b.amenity_id === 'object' && b.amenity_id ? (b.amenity_id as any).location || '' : '';
};

const formatDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
};

export default function MyBookingsPage() {
  const { toast } = useToast();
  const { getMyBookings, cancelBooking, getRefundPreview } = useAmenityBookings();

  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const [cancelTarget, setCancelTarget] = useState<AmenityBooking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const status = statusFilter === 'all' ? undefined : statusFilter;
      const res = await getMyBookings(1, 50, status);
      setBookings(res.data);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBookings(); /* eslint-disable-next-line */ }, [statusFilter]);

  const openCancelDialog = async (b: AmenityBooking) => {
    setCancelTarget(b);
    setCancelReason('');
    setPreview(null);
    setPreviewLoading(true);
    try {
      const res = await getRefundPreview(b._id);
      setPreview(res.data);
    } catch (e: any) {
      toast({ title: 'Could not load refund preview', description: e.message, variant: 'destructive' });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await cancelBooking(cancelTarget._id, cancelReason);
      const summary = res?.refund_summary;
      const refundTotal = summary
        ? summary.refund_deposit_amount + summary.refund_usage_fee
        : 0;
      toast({
        title: 'Booking cancelled',
        description: summary
          ? `Refund ${formatPaiseToRupees(refundTotal)} • ${summary.refund_status.replace('_', ' ')}.`
          : 'Your booking has been cancelled.',
      });
      setCancelTarget(null);
      fetchBookings();
    } catch (e: any) {
      toast({ title: 'Cancellation failed', description: e.message, variant: 'destructive' });
    } finally {
      setCancelling(false);
    }
  };

  const canCancel = (s: string) => s === 'pending' || s === 'approved';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Bookings</h1>
          <p className="text-gray-600 mt-1">Track and manage your amenity reservation requests.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchBookings} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button asChild>
            <Link href="/amenities">
              <Plus className="h-4 w-4 mr-2" />
              New Booking
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label className="text-sm text-gray-600">Status:</label>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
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

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : bookings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarDays className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No bookings yet</h3>
            <p className="text-gray-600 mt-1">Reserve a society amenity to get started.</p>
            <Button className="mt-4" asChild>
              <Link href="/amenities">Browse Amenities</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {bookings.map((b) => {
            const refundTotal = (b.refund_deposit_amount || 0) + (b.refund_usage_fee || 0);
            return (
              <Card key={b._id}>
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-semibold text-gray-900">{amenityName(b)}</h3>
                        <BookingStatusBadge status={b.status} />
                        {b.refund_status && <RefundStatusBadge status={b.refund_status} />}
                        {b.is_on_blackout && (
                          <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">
                            ⚠ Date blocked
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-4 w-4 text-gray-400" /> {formatDate(b.booking_date)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4 text-gray-400" /> {b.start_time} – {b.end_time}
                        </span>
                        {amenityLocation(b) && (
                          <span className="flex items-center gap-1">
                            <MapPin className="h-4 w-4 text-gray-400" /> {amenityLocation(b)}
                          </span>
                        )}
                        <span>Attendees: {b.attendee_count}</span>
                        <span className="flex items-center gap-1">
                          <IndianRupee className="h-4 w-4 text-gray-400" /> Paid: <strong>{formatPaiseToRupees(b.total_amount)}</strong>
                        </span>
                      </div>
                      <p className="text-sm text-gray-700">Purpose: {b.purpose}</p>
                      {b.admin_notes && (
                        <p className="text-sm text-gray-600 italic border-l-2 border-blue-200 pl-3">
                          Admin note: {b.admin_notes}
                        </p>
                      )}
                      {b.cancel_reason && (
                        <p className="text-sm text-gray-600 italic border-l-2 border-slate-200 pl-3">
                          Your cancellation reason: {b.cancel_reason}
                        </p>
                      )}

                      {/* Refund / penalty breakdown for cancelled bookings */}
                      {b.status === 'cancelled' && (
                        <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Refundable deposit</span>
                            <span className="font-medium">{formatPaiseToRupees(b.refund_deposit_amount || 0)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Refundable usage fee</span>
                            <span className="font-medium">{formatPaiseToRupees(b.refund_usage_fee || 0)}</span>
                          </div>
                          {(b.penalty_amount || 0) > 0 && (
                            <div className="flex justify-between text-red-700">
                              <span>Forfeited / penalty</span>
                              <span className="font-medium">{formatPaiseToRupees(b.penalty_amount || 0)}</span>
                            </div>
                          )}
                          <div className="flex justify-between border-t pt-2 mt-2 font-semibold">
                            <span>Total refund</span>
                            <span className="text-blue-700">{formatPaiseToRupees(refundTotal)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                    {canCancel(b.status) && (
                      <Button variant="outline" className="text-red-600 hover:text-red-700" onClick={() => openCancelDialog(b)}>
                        <XCircle className="h-4 w-4 mr-2" />
                        Cancel Booking
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!cancelTarget} onOpenChange={(o) => { if (!o && !cancelling) setCancelTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Booking</DialogTitle>
            <DialogDescription>
              You are about to cancel <strong>{cancelTarget ? amenityName(cancelTarget) : ''}</strong> on{' '}
              <strong>{cancelTarget?.booking_date} {cancelTarget?.start_time}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {previewLoading ? (
              <div className="flex items-center justify-center py-6 text-sm text-gray-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Calculating refund…
              </div>
            ) : preview ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
                {!preview.cancellable ? (
                  <p className="text-red-700">This booking can no longer be cancelled.</p>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Refundable deposit</span>
                      <span className="font-medium">{formatPaiseToRupees(preview.refund_deposit_amount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Refundable usage fee</span>
                      <span className="font-medium">{formatPaiseToRupees(preview.refund_usage_fee)}</span>
                    </div>
                    {preview.penalty_amount > 0 && (
                      <div className="flex justify-between text-red-700">
                        <span>Forfeited / penalty</span>
                        <span className="font-medium">{formatPaiseToRupees(preview.penalty_amount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t pt-2 mt-2 font-semibold">
                      <span>Estimated refund</span>
                      <span className="text-blue-700">
                        {formatPaiseToRupees(preview.refund_deposit_amount + preview.refund_usage_fee)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 pt-1">
                      {preview.refund_status === 'forfeited'
                        ? 'Cancellation after start time — no refund applies.'
                        : preview.refund_status === 'pending_refund'
                          ? 'Refund will be processed by the society manager.'
                          : ''}
                    </p>
                  </>
                )}
              </div>
            ) : null}

            <div>
              <Label htmlFor="cancel_reason">Reason for cancellation (optional)</Label>
              <Textarea
                id="cancel_reason"
                rows={2}
                maxLength={200}
                placeholder="Help the society understand why you are cancelling…"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)} disabled={cancelling}>Keep Booking</Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelling || previewLoading || (preview ? !preview.cancellable : false)}>
              {cancelling && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm Cancellation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
