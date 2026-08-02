'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAmenities, AmenityBooking, Amenity, RefundPreview } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatPaise } from '@/lib/utils';
import { getBookingStatusBadge, getRefundBadge } from '@/components/shared/BookingBadges';
import { CalendarClock, Plus } from 'lucide-react';

// Owner-facing amenity booking list with cancel (+ refund preview) action.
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
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    fetchBookings(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const fetchBookings = async (page: number) => {
    setDataLoading(true);
    try {
      const status = statusFilter === 'all' ? undefined : statusFilter;
      const response = await getMyBookings(page, 10, status);
      setBookings(response.data);
      setPagination(response.pagination);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setDataLoading(false);
    }
  };

  const openCancel = async (b: AmenityBooking) => {
    setCancelTarget(b);
    setCancelReason('');
    setPreview(null);
    setPreviewLoading(true);
    try {
      const res = await getRefundPreview(b._id);
      setPreview(res.data);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelBooking(cancelTarget._id, cancelReason.trim() || undefined);
      toast({ title: 'Booking cancelled', description: 'Your booking has been cancelled.' });
      setCancelTarget(null);
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({ title: 'Cancel failed', description: error.message, variant: 'destructive' });
    } finally {
      setCancelling(false);
    }
  };

  const amenityName = (b: AmenityBooking) =>
    typeof b.amenity_id === 'object' ? (b.amenity_id as Amenity).name : 'Amenity';

  const canCancel = (status: string) => status === 'pending' || status === 'approved';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Bookings</h1>
          <p className="text-gray-600 mt-1">View and manage your amenity bookings</p>
        </div>
        <Link href="/amenities/new">
          <Button className="gap-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800">
            <Plus className="w-4 h-4" /> New Booking
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-blue-600" /> Booking History
          </CardTitle>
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
                {statusFilter !== 'all' ? 'No bookings with this status.' : "You haven't booked any amenity yet."}
              </p>
              <Link href="/amenities/new">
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
                      <TableHead>Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Refund</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookings.map((b) => (
                      <TableRow key={b._id}>
                        <TableCell className="font-medium">{amenityName(b)}</TableCell>
                        <TableCell>{b.booking_date}</TableCell>
                        <TableCell>{b.start_time} – {b.end_time}</TableCell>
                        <TableCell>{formatPaise(b.total_amount)}</TableCell>
                        <TableCell>{getBookingStatusBadge(b.status)}</TableCell>
                        <TableCell>
                          {b.refund_status === 'not_applicable' ? (
                            <span className="text-sm text-gray-400">—</span>
                          ) : (
                            <div className="space-y-1">
                              {getRefundBadge(b.refund_status)}
                              <div className="text-xs text-gray-500">
                                Refund {formatPaise(b.refund_deposit_amount + b.refund_usage_fee)}
                                {b.penalty_amount > 0 && ` · Penalty ${formatPaise(b.penalty_amount)}`}
                              </div>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {canCancel(b.status) ? (
                            <Button variant="outline" size="sm" onClick={() => openCancel(b)}>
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

              {pagination.pages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-gray-500">
                    Showing {(pagination.current - 1) * 10 + 1} to{' '}
                    {Math.min(pagination.current * 10, pagination.total)} of {pagination.total}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={pagination.current === 1} onClick={() => fetchBookings(pagination.current - 1)}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" disabled={pagination.current === pagination.pages} onClick={() => fetchBookings(pagination.current + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Cancel dialog with refund preview */}
      <Dialog open={!!cancelTarget} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Booking</DialogTitle>
            <DialogDescription>Review the refund that will apply before confirming.</DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-3 rounded-lg text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">Amenity</span><span>{amenityName(cancelTarget)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">When</span><span>{cancelTarget.booking_date} {cancelTarget.start_time}–{cancelTarget.end_time}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Paid total</span><span>{formatPaise(cancelTarget.total_amount)}</span></div>
              </div>

              {/* Refund preview */}
              {previewLoading ? (
                <div className="h-16 bg-gray-100 rounded animate-pulse" />
              ) : preview ? (
                <div className="border rounded-lg p-3 text-sm space-y-1">
                  <p className="font-medium text-gray-700 mb-1">Refund preview</p>
                  <div className="flex justify-between"><span className="text-gray-500">Deposit refund</span><span>{formatPaise(preview.refund_deposit_amount)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Usage fee refund</span><span>{formatPaise(preview.refund_usage_fee)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Penalty</span><span className="text-red-600">{formatPaise(preview.penalty_amount)}</span></div>
                  <div className="flex justify-between font-medium pt-1 border-t mt-1">
                    <span>Total refund</span>
                    <span>{formatPaise(preview.refund_deposit_amount + preview.refund_usage_fee)}</span>
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="reason">Reason (optional)</Label>
                <Textarea
                  id="reason"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={2}
                  maxLength={200}
                  placeholder="Let the manager know why you're cancelling"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)} disabled={cancelling}>Keep Booking</Button>
            <Button onClick={handleCancel} disabled={cancelling} className="bg-red-600 hover:bg-red-700">
              {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
