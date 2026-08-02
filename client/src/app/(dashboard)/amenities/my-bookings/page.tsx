'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  useAmenities,
  AmenityBooking,
  RefundPreview,
  formatPaise,
} from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { CalendarPlus } from 'lucide-react';

const amenityName = (booking: AmenityBooking) =>
  typeof booking.amenity_id === 'object' ? booking.amenity_id.name : '';

export default function MyBookingsPage() {
  const { toast } = useToast();
  const { getMyBookings, cancelBooking, getRefundPreview } = useAmenities();

  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dataLoading, setDataLoading] = useState(true);

  // Cancel dialog state
  const [cancelTarget, setCancelTarget] = useState<AmenityBooking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [refundPreview, setRefundPreview] = useState<RefundPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    fetchBookings(1);
  }, [statusFilter]);

  const fetchBookings = async (page: number) => {
    setDataLoading(true);
    try {
      const status = statusFilter === 'all' ? undefined : statusFilter;
      const response = await getMyBookings(page, 10, status);
      setBookings(response.data);
      setPagination(response.pagination);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch bookings',
        variant: 'destructive',
      });
    } finally {
      setDataLoading(false);
    }
  };

  const openCancelDialog = async (booking: AmenityBooking) => {
    setCancelTarget(booking);
    setCancelReason('');
    setRefundPreview(null);
    setPreviewLoading(true);
    try {
      const response = await getRefundPreview(booking._id);
      setRefundPreview(response.data);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to compute refund preview',
        variant: 'destructive',
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelBooking(cancelTarget._id, cancelReason.trim() || undefined);
      toast({ title: 'Booking Cancelled', description: 'Your booking has been cancelled.' });
      setCancelTarget(null);
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to cancel booking',
        variant: 'destructive',
      });
    } finally {
      setCancelling(false);
    }
  };

  const getStatusBadge = (status: string) => {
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

  const getRefundBadge = (booking: AmenityBooking) => {
    if (booking.status !== 'cancelled') return null;
    switch (booking.refund_status) {
      case 'pending_refund':
        return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 w-fit">Refund pending</Badge>;
      case 'refunded':
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100 w-fit">Refunded</Badge>;
      case 'forfeited':
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100 w-fit">Forfeited</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Bookings</h1>
          <p className="text-gray-600 mt-1">Track and manage your amenity bookings</p>
        </div>
        <Link href="/amenities">
          <Button className="gap-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800">
            <CalendarPlus className="w-4 h-4" /> New Booking
          </Button>
        </Link>
      </div>

      {/* Filter and Table */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle>Booking History</CardTitle>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          {dataLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse flex items-center gap-4 p-4 border rounded-lg">
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-12">
              <span className="text-5xl mb-4 block">📅</span>
              <h3 className="text-lg font-medium text-gray-900">No bookings found</h3>
              <p className="text-gray-500 mt-1">
                {statusFilter !== 'all'
                  ? 'No bookings with this status.'
                  : "You haven't booked any amenities yet."}
              </p>
              <Link href="/amenities">
                <Button className="mt-4">Book an Amenity</Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Amenity</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookings.map((booking) => (
                      <TableRow key={booking._id}>
                        <TableCell className="font-medium">{amenityName(booking)}</TableCell>
                        <TableCell>{booking.booking_date}</TableCell>
                        <TableCell>
                          {booking.start_time} – {booking.end_time}
                        </TableCell>
                        <TableCell>{formatPaise(booking.total_amount)}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            {getStatusBadge(booking.status)}
                            {getRefundBadge(booking)}
                            {booking.status === 'cancelled' && booking.refund_status !== 'not_applicable' && (
                              <span className="text-xs text-gray-500">
                                Refund {formatPaise(booking.refund_deposit_amount + booking.refund_usage_fee)}
                                {booking.penalty_amount > 0 && ` · Penalty ${formatPaise(booking.penalty_amount)}`}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {['pending', 'approved'].includes(booking.status) ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-600 border-red-200 hover:bg-red-50"
                              onClick={() => openCancelDialog(booking)}
                            >
                              Cancel
                            </Button>
                          ) : (
                            <span className="text-sm text-gray-400">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {pagination.pages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-gray-500">
                    Showing {(pagination.current - 1) * 10 + 1} to{' '}
                    {Math.min(pagination.current * 10, pagination.total)} of {pagination.total}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.current === 1}
                      onClick={() => fetchBookings(pagination.current - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pagination.current === pagination.pages}
                      onClick={() => fetchBookings(pagination.current + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Cancel Dialog with refund preview */}
      <Dialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Booking</DialogTitle>
            <DialogDescription>
              {cancelTarget &&
                `${amenityName(cancelTarget)} · ${cancelTarget.booking_date} ${cancelTarget.start_time}–${cancelTarget.end_time}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Refund preview computed by the server at this moment */}
            {previewLoading ? (
              <div className="animate-pulse h-20 bg-gray-100 rounded-lg"></div>
            ) : refundPreview ? (
              <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-1">
                {refundPreview.refund_status === 'forfeited' ? (
                  <p className="text-red-600 font-medium">
                    No refund — the slot has already started.
                  </p>
                ) : (
                  <>
                    <p className="text-gray-700">
                      Refund if you cancel now:{' '}
                      <span className="font-semibold text-green-700">
                        {formatPaise(refundPreview.refund_deposit_amount + refundPreview.refund_usage_fee)}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500">
                      Deposit {formatPaise(refundPreview.refund_deposit_amount)} + Usage fee{' '}
                      {formatPaise(refundPreview.refund_usage_fee)}
                    </p>
                  </>
                )}
                {refundPreview.penalty_amount > 0 && (
                  <p className="text-xs text-red-600">
                    Penalty (forfeited): {formatPaise(refundPreview.penalty_amount)}
                  </p>
                )}
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="cancel-reason">Reason (optional)</Label>
              <Textarea
                id="cancel-reason"
                maxLength={200}
                placeholder="Why are you cancelling?"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>

            <Button
              className="w-full bg-red-600 hover:bg-red-700"
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
