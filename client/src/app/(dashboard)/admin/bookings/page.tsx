'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAmenities, Pagination } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Amenity, AmenityBooking, BookingStatus } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { RefreshCw, Loader2, CheckCircle2, XCircle, CalendarClock, Banknote, CheckCheck } from 'lucide-react';

const getRefundBadge = (status: string) => {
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

const amenityName = (booking: AmenityBooking): string =>
  typeof booking.amenity_id === 'object' && booking.amenity_id !== null
    ? booking.amenity_id.name
    : 'Unknown';

const residentName = (booking: AmenityBooking): string =>
  typeof booking.user_id === 'object' && booking.user_id !== null
    ? booking.user_id.name
    : 'Unknown';

export default function AdminBookingsPage() {
  const { toast } = useToast();
  const { getAmenities, getAllBookings, reviewBooking, markRefunded, completeBooking, loading } = useAmenities();

  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ current: 1, pages: 1, total: 0, limit: 10 });
  const [stats, setStats] = useState<Record<string, number>>({});
  const [dataLoading, setDataLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [amenityFilter, setAmenityFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [reviewTarget, setReviewTarget] = useState<AmenityBooking | null>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected'>('approved');
  const [adminNotes, setAdminNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await getAmenities(true);
        setAmenities(response.data);
      } catch {
        // non-critical
      }
    };
    load();
  }, [getAmenities]);

  const fetchBookings = useCallback(async (page = 1) => {
    setDataLoading(true);
    try {
      const response = await getAllBookings(page, 10, {
        status: statusFilter === 'all' ? undefined : (statusFilter as BookingStatus),
        amenity_id: amenityFilter === 'all' ? undefined : amenityFilter,
        date: dateFilter || undefined,
      });
      setBookings(response.data);
      setPagination(response.pagination);
      if (response.stats) setStats(response.stats);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setDataLoading(false);
    }
  }, [statusFilter, amenityFilter, dateFilter, getAllBookings, toast]);

  useEffect(() => {
    fetchBookings(1);
  }, [fetchBookings]);

  const openReview = (booking: AmenityBooking, action: 'approved' | 'rejected') => {
    setReviewTarget(booking);
    setReviewAction(action);
    setAdminNotes('');
  };

  const handleReview = async () => {
    if (!reviewTarget) return;
    setReviewing(true);
    try {
      await reviewBooking(reviewTarget._id, reviewAction, adminNotes.trim() || undefined);
      toast({
        title: reviewAction === 'approved' ? 'Booking Approved' : 'Booking Rejected',
        description: 'The booking status has been updated',
      });
      setReviewTarget(null);
      fetchBookings(pagination.current);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setReviewing(false);
    }
  };

  const handleMarkRefunded = async (booking: AmenityBooking) => {
    try {
      await markRefunded(booking._id);
      toast({ title: 'Refund Completed', description: 'The refund has been marked as paid' });
      fetchBookings(pagination.current);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleComplete = async (booking: AmenityBooking) => {
    try {
      await completeBooking(booking._id);
      toast({ title: 'Booking Completed', description: 'The booking has been marked as completed' });
      fetchBookings(pagination.current);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const statCards = [
    { key: 'pending', label: 'Pending', color: 'text-amber-600' },
    { key: 'approved', label: 'Approved', color: 'text-green-600' },
    { key: 'rejected', label: 'Rejected', color: 'text-red-600' },
    { key: 'cancelled', label: 'Cancelled', color: 'text-gray-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Booking Requests</h1>
          <p className="text-gray-600 mt-1">Review and manage amenity reservations</p>
        </div>
        <Button variant="outline" onClick={() => fetchBookings(pagination.current)} disabled={dataLoading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${dataLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Card key={s.key}>
            <CardContent className="pt-6">
              <p className="text-sm font-medium text-gray-600">{s.label}</p>
              <p className={`text-2xl font-bold ${s.color}`}>{stats[s.key] ?? 0}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={amenityFilter} onValueChange={setAmenityFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="All amenities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Amenities</SelectItem>
            {amenities.map((a) => (
              <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="w-full sm:w-[180px]"
        />
        {(dateFilter || amenityFilter !== 'all' || statusFilter !== 'all') && (
          <Button
            variant="ghost"
            onClick={() => {
              setStatusFilter('all');
              setAmenityFilter('all');
              setDateFilter('');
            }}
          >
            Clear
          </Button>
        )}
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
              <p className="text-gray-600 mt-1">No reservations match the current filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Resident</TableHead>
                    <TableHead>Flat</TableHead>
                    <TableHead>Amenity</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Refund</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bookings.map((booking) => {
                    const canMarkRefunded = booking.status === 'cancelled' && booking.refund_status === 'pending_refund';
                    const canComplete = booking.status === 'approved';
                    return (
                    <TableRow key={booking._id}>
                      <TableCell className="font-medium">{residentName(booking)}</TableCell>
                      <TableCell>{booking.flat_no}</TableCell>
                      <TableCell>{amenityName(booking)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span>{booking.booking_date}</span>
                          {booking.is_on_blackout && (
                            <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Blackout</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{booking.start_time} - {booking.end_time}</TableCell>
                      <TableCell>{formatCurrency(booking.total_amount)}</TableCell>
                      <TableCell>{getStatusBadge(booking.status)}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {getRefundBadge(booking.refund_status)}
                          {booking.refund_status === 'pending_refund' && (
                            <span className="text-xs text-gray-500">
                              {formatCurrency((booking.refund_deposit_amount || 0) + (booking.refund_usage_fee || 0))}
                            </span>
                          )}
                          {booking.refund_status === 'forfeited' && booking.penalty_amount > 0 && (
                            <span className="text-xs text-red-600">Penalty {formatCurrency(booking.penalty_amount)}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {booking.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => openReview(booking, 'approved')}
                              >
                                <CheckCircle2 className="h-4 w-4 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-600 hover:bg-red-50"
                                onClick={() => openReview(booking, 'rejected')}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                Reject
                              </Button>
                            </>
                          )}
                          {canMarkRefunded && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-green-700 hover:bg-green-50"
                              onClick={() => handleMarkRefunded(booking)}
                            >
                              <Banknote className="h-4 w-4 mr-1" />
                              Mark Refunded
                            </Button>
                          )}
                          {canComplete && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleComplete(booking)}
                            >
                              <CheckCheck className="h-4 w-4 mr-1" />
                              Complete
                            </Button>
                          )}
                          {booking.status !== 'pending' && !canMarkRefunded && !canComplete && (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {pagination.pages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Page {pagination.current} of {pagination.pages} ({pagination.total} total)
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={pagination.current <= 1 || dataLoading} onClick={() => fetchBookings(pagination.current - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={pagination.current >= pagination.pages || dataLoading} onClick={() => fetchBookings(pagination.current + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!reviewTarget} onOpenChange={(open) => !open && setReviewTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewAction === 'approved' ? 'Approve Booking' : 'Reject Booking'}
            </DialogTitle>
            <DialogDescription>
              {reviewTarget && (
                <>
                  {residentName(reviewTarget)} (Flat {reviewTarget.flat_no}) — {amenityName(reviewTarget)} on{' '}
                  {reviewTarget.booking_date} ({reviewTarget.start_time} - {reviewTarget.end_time})
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="admin_notes">Admin Notes (optional)</Label>
              <Textarea
                id="admin_notes"
                rows={3}
                maxLength={500}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder={reviewAction === 'rejected' ? 'Reason for rejection...' : 'Additional notes...'}
              />
            </div>
            {reviewTarget && (
              <p className="text-sm text-gray-600">
                Purpose: {reviewTarget.purpose} · Attendees: {reviewTarget.attendee_count}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewTarget(null)} disabled={reviewing}>
              Cancel
            </Button>
            <Button
              onClick={handleReview}
              disabled={reviewing || loading}
              className={reviewAction === 'approved' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}
            >
              {reviewing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {reviewAction === 'approved' ? 'Confirm Approval' : 'Confirm Rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
