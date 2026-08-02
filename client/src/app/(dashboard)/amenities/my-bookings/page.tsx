'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAmenities, Pagination } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { AmenityBooking, BookingStatus, RefundPreview } from '@/types';
import { formatCurrency } from '@/lib/utils';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, RefreshCw, Loader2, CalendarClock, XCircle } from 'lucide-react';

const getRefundStatusBadge = (status: string) => {
  switch (status) {
    case 'pending_refund':
      return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Refund Pending</Badge>;
    case 'refunded':
      return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Refunded</Badge>;
    case 'forfeited':
      return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Forfeited</Badge>;
    default:
      return null;
  }
};

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' },
];

const getStatusBadge = (status: BookingStatus) => {
  switch (status) {
    case 'pending':
      return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Pending</Badge>;
    case 'approved':
      return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>;
    case 'rejected':
      return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Rejected</Badge>;
    case 'cancelled':
      return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">Cancelled</Badge>;
    case 'completed':
      return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Completed</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const amenityName = (booking: AmenityBooking): string => {
  return typeof booking.amenity_id === 'object' && booking.amenity_id !== null
    ? booking.amenity_id.name
    : 'Unknown amenity';
};

export default function MyBookingsPage() {
  const { toast } = useToast();
  const { getMyBookings, cancelBooking, getRefundPreview, loading } = useAmenities();

  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current: 1, pages: 1, total: 0, limit: 10 });
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dataLoading, setDataLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<AmenityBooking | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundPreview, setRefundPreview] = useState<RefundPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fetchBookings = useCallback(async (page = 1) => {
    setDataLoading(true);
    try {
      const status = statusFilter === 'all' ? undefined : (statusFilter as BookingStatus);
      const response = await getMyBookings(page, 10, status);
      setBookings(response.data);
      setPagination(response.pagination);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setDataLoading(false);
    }
  }, [statusFilter, getMyBookings, toast]);

  useEffect(() => {
    fetchBookings(1);
  }, [fetchBookings]);

  const openCancelDialog = async (booking: AmenityBooking) => {
    setCancelTarget(booking);
    setCancelReason('');
    setRefundPreview(null);
    setPreviewLoading(true);
    try {
      const response = await getRefundPreview(booking._id);
      setRefundPreview(response.data);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      await cancelBooking(cancelTarget._id, cancelReason);
      toast({ title: 'Booking Cancelled', description: 'Your booking has been cancelled' });
      setCancelTarget(null);
      fetchBookings(pagination.current);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setCancelLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Bookings</h1>
          <p className="text-gray-600 mt-1">View and manage your amenity reservations</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => fetchBookings(pagination.current)} disabled={dataLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${dataLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link href="/amenities/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              New Booking
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {dataLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : bookings.length === 0 ? (
            <div className="py-12 text-center">
              <CalendarClock className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900">No Bookings Found</h3>
              <p className="text-gray-600 mt-1">You haven&apos;t made any bookings yet.</p>
              <Link href="/amenities">
                <Button className="mt-4">
                  <Plus className="h-4 w-4 mr-2" />
                  Browse Amenities
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Amenity</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.map((booking) => {
                  const canCancel = booking.status === 'pending' || booking.status === 'approved';
                  return (
                    <TableRow key={booking._id}>
                      <TableCell className="font-medium">{amenityName(booking)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{booking.booking_date}</span>
                          {booking.is_on_blackout && (
                            <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Blackout</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{booking.start_time} - {booking.end_time}</TableCell>
                      <TableCell className="max-w-[200px] truncate" title={booking.purpose}>{booking.purpose}</TableCell>
                      <TableCell>{formatCurrency(booking.total_amount)}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {getStatusBadge(booking.status)}
                          {booking.status === 'cancelled' && getRefundStatusBadge(booking.refund_status)}
                          {booking.status === 'cancelled' && booking.refund_status === 'refunded' && (
                            <span className="text-xs text-green-700">
                              Refunded {formatCurrency((booking.refund_deposit_amount || 0) + (booking.refund_usage_fee || 0))}
                            </span>
                          )}
                          {booking.status === 'cancelled' && booking.refund_status === 'pending_refund' && (
                            <span className="text-xs text-amber-700">
                              Refund {formatCurrency((booking.refund_deposit_amount || 0) + (booking.refund_usage_fee || 0))} pending
                            </span>
                          )}
                          {booking.status === 'cancelled' && booking.refund_status === 'forfeited' && booking.penalty_amount > 0 && (
                            <span className="text-xs text-red-700">
                              Forfeited {formatCurrency(booking.penalty_amount)}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {canCancel ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => openCancelDialog(booking)}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Cancel
                          </Button>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {pagination.pages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Page {pagination.current} of {pagination.pages} ({pagination.total} total)
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.current <= 1 || dataLoading}
              onClick={() => fetchBookings(pagination.current - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.current >= pagination.pages || dataLoading}
              onClick={() => fetchBookings(pagination.current + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Booking</DialogTitle>
            <DialogDescription>
              {cancelTarget && (
                <>
                  Are you sure you want to cancel your booking of{' '}
                  <strong>{amenityName(cancelTarget)}</strong> on {cancelTarget.booking_date}{' '}
                  ({cancelTarget.start_time} - {cancelTarget.end_time})?
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {previewLoading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            </div>
          ) : refundPreview && (
            <div className="space-y-3 rounded-lg bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-gray-700">Refund Preview</p>
              <div className="flex justify-between">
                <span className="text-gray-500">Deposit refund:</span>
                <span className="font-medium">{formatCurrency(refundPreview.refund_deposit_amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Usage fee refund:</span>
                <span className="font-medium">{formatCurrency(refundPreview.refund_usage_fee)}</span>
              </div>
              {refundPreview.penalty_amount > 0 && (
                <div className="flex justify-between text-red-600">
                  <span>Penalty / forfeited:</span>
                  <span className="font-medium">-{formatCurrency(refundPreview.penalty_amount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-2">
                <span className="text-gray-700 font-semibold">Refund status:</span>
                <span>{getRefundStatusBadge(refundPreview.refund_status)}</span>
              </div>
              {typeof refundPreview.hours_until_start === 'number' && (
                <p className="text-xs text-gray-500">
                  {refundPreview.hours_until_start < 0
                    ? 'This booking has already started; no refund applies.'
                    : `${refundPreview.hours_until_start.toFixed(1)} hours until start time.`}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="cancel_reason">Reason (optional)</Label>
            <Textarea
              id="cancel_reason"
              rows={2}
              maxLength={200}
              placeholder="Why are you cancelling?"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)} disabled={cancelLoading}>
              Keep Booking
            </Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelLoading || loading || previewLoading}>
              {cancelLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirm Cancellation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
