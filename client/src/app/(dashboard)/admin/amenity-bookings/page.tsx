'use client';

import { useState, useEffect } from 'react';
import {
  useAmenities,
  Amenity,
  AmenityBooking,
  AmenitySchedule,
  formatPaise,
} from '@/hooks/useAmenities';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
import { CheckCircle, XCircle } from 'lucide-react';

export default function AdminAmenityBookingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { getAmenities, getAllBookings, reviewBooking, cancelBooking, getAmenitySchedule, markRefunded } = useAmenities();
  const isManager = user?.role === 'manager';

  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [amenityFilter, setAmenityFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [dataLoading, setDataLoading] = useState(true);

  // Read-only schedule board state
  const [scheduleAmenityId, setScheduleAmenityId] = useState<string>('');
  const [scheduleDate, setScheduleDate] = useState<string>('');
  const [schedule, setSchedule] = useState<AmenitySchedule | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<AmenityBooking | null>(null);
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected'>('approved');
  const [adminNotes, setAdminNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getAmenities(true)
      .then((res) => {
        setAmenities(res.data);
        if (res.data.length > 0) setScheduleAmenityId(res.data[0]._id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchBookings(1);
  }, [statusFilter, amenityFilter, dateFilter]);

  // Load schedule board data when amenity/date selection changes
  useEffect(() => {
    if (!scheduleAmenityId || !scheduleDate) {
      setSchedule(null);
      return;
    }
    setScheduleLoading(true);
    getAmenitySchedule(scheduleAmenityId, scheduleDate)
      .then((res) => setSchedule(res.data))
      .catch((error: any) => {
        toast({
          title: 'Error',
          description: error.message || 'Failed to load schedule',
          variant: 'destructive',
        });
        setSchedule(null);
      })
      .finally(() => setScheduleLoading(false));
  }, [scheduleAmenityId, scheduleDate]);

  const fetchBookings = async (page: number) => {
    setDataLoading(true);
    try {
      const response = await getAllBookings(page, 10, {
        status: statusFilter === 'all' ? undefined : statusFilter,
        amenity_id: amenityFilter === 'all' ? undefined : amenityFilter,
        date: dateFilter || undefined,
      });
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

  const openReviewDialog = (booking: AmenityBooking, action: 'approved' | 'rejected') => {
    setSelectedBooking(booking);
    setReviewAction(action);
    setAdminNotes('');
    setReviewDialogOpen(true);
  };

  const handleReview = async () => {
    if (!selectedBooking) return;
    setSubmitting(true);
    try {
      await reviewBooking(selectedBooking._id, reviewAction, adminNotes.trim() || undefined);
      toast({
        title: reviewAction === 'approved' ? 'Booking Approved' : 'Booking Rejected',
        description: `The booking has been ${reviewAction}.`,
      });
      setReviewDialogOpen(false);
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to review booking',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (booking: AmenityBooking) => {
    try {
      await cancelBooking(booking._id);
      toast({ title: 'Booking Cancelled', description: 'The booking has been cancelled.' });
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to cancel booking',
        variant: 'destructive',
      });
    }
  };

  const handleMarkRefunded = async (booking: AmenityBooking) => {
    try {
      await markRefunded(booking._id);
      toast({ title: 'Refund Marked', description: 'The refund has been marked as paid.' });
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to mark refund',
        variant: 'destructive',
      });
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

  const getAmenityName = (booking: AmenityBooking) =>
    typeof booking.amenity_id === 'object' ? booking.amenity_id.name : '';

  const getBookedBy = (booking: AmenityBooking) =>
    typeof booking.user_id === 'object' ? booking.user_id.name : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Amenity Bookings</h1>
        <p className="text-gray-600 mt-1">Review and manage booking requests</p>
      </div>

      {/* Day Schedule Board (read-only) */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Day Schedule</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Select value={scheduleAmenityId} onValueChange={setScheduleAmenityId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select amenity" />
              </SelectTrigger>
              <SelectContent>
                {amenities.map((a) => (
                  <SelectItem key={a._id} value={a._id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="date"
              className="w-[180px]"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
            />
          </div>

          {!scheduleDate ? (
            <p className="text-sm text-gray-500">Pick an amenity and a date to view its day schedule.</p>
          ) : scheduleLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="animate-pulse h-14 bg-gray-100 rounded-md"></div>
              ))}
            </div>
          ) : schedule ? (
            <div className="space-y-4">
              {schedule.blackout && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md p-3">
                  This date is blacked out — the amenity is unavailable all day.
                </p>
              )}
              {/* Slot remaining capacity grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {schedule.remaining_capacity_by_slot.map((slot) => (
                  <div
                    key={slot.start_time}
                    className={`rounded-md border p-2 text-center ${
                      slot.remaining_capacity === 0
                        ? 'bg-gray-50 border-gray-100'
                        : 'bg-green-50 border-green-100'
                    }`}
                  >
                    <p className={`text-sm font-medium ${slot.remaining_capacity === 0 ? 'text-gray-400' : 'text-green-800'}`}>
                      {slot.start_time}–{slot.end_time}
                    </p>
                    <p className={`text-xs ${slot.remaining_capacity === 0 ? 'text-gray-400' : 'text-green-600'}`}>
                      {slot.remaining_capacity === 0
                        ? 'Full'
                        : `${slot.remaining_capacity}/${schedule.capacity} left`}
                    </p>
                  </div>
                ))}
              </div>
              {/* Occupied segments */}
              {schedule.occupied.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-2">Occupied slots</p>
                  <div className="space-y-1">
                    {schedule.occupied.map((o) => (
                      <div
                        key={o.booking_id}
                        className="flex items-center gap-3 text-sm text-gray-600 bg-slate-50 rounded-md px-3 py-2"
                      >
                        <span className="font-medium">{o.start_time}–{o.end_time}</span>
                        <span>Flat {o.flat_no}</span>
                        <span>{o.attendee_count} attendee{o.attendee_count > 1 ? 's' : ''}</span>
                        <Badge
                          className={
                            o.status === 'approved'
                              ? 'bg-green-100 text-green-800 hover:bg-green-100'
                              : 'bg-amber-100 text-amber-800 hover:bg-amber-100'
                          }
                        >
                          {o.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-col gap-4 space-y-0 pb-4">
          <div className="flex items-center justify-between">
            <CardTitle>All Bookings</CardTitle>
          </div>
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Status" />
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

            <Select value={amenityFilter} onValueChange={setAmenityFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Amenity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Amenities</SelectItem>
                {amenities.map((a) => (
                  <SelectItem key={a._id} value={a._id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="date"
              className="w-[180px]"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
            {dateFilter && (
              <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>
                Clear date
              </Button>
            )}
          </div>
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
              <p className="text-gray-500 mt-1">No bookings match the current filters.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Amenity</TableHead>
                      <TableHead>Resident</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Purpose</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bookings.map((booking) => (
                      <TableRow key={booking._id}>
                        <TableCell className="font-medium">{getAmenityName(booking)}</TableCell>
                        <TableCell>
                          <div>
                            <p className="text-sm font-medium">{getBookedBy(booking)}</p>
                            <p className="text-xs text-gray-500">Flat {booking.flat_no}</p>
                          </div>
                        </TableCell>
                        <TableCell>{booking.booking_date}</TableCell>
                        <TableCell>
                          {booking.start_time} – {booking.end_time}
                        </TableCell>
                        <TableCell className="max-w-[200px]">
                          <p className="truncate" title={booking.purpose}>{booking.purpose}</p>
                        </TableCell>
                        <TableCell>{formatPaise(booking.total_amount)}</TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            {getStatusBadge(booking.status)}
                            {booking.is_on_blackout && (
                              <Badge className="bg-red-100 text-red-800 hover:bg-red-100 w-fit">
                                Blackout date
                              </Badge>
                            )}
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
                          <div className="flex gap-2 flex-wrap">
                            {booking.status === 'pending' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-green-600 border-green-200 hover:bg-green-50"
                                  onClick={() => openReviewDialog(booking, 'approved')}
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-red-600 border-red-200 hover:bg-red-50"
                                  onClick={() => openReviewDialog(booking, 'rejected')}
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </Button>
                              </>
                            )}
                            {['pending', 'approved'].includes(booking.status) && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleCancel(booking)}
                              >
                                Cancel
                              </Button>
                            )}
                            {isManager && booking.refund_status === 'pending_refund' && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-green-600 border-green-200 hover:bg-green-50"
                                onClick={() => handleMarkRefunded(booking)}
                              >
                                Mark Refunded
                              </Button>
                            )}
                          </div>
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

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reviewAction === 'approved' ? 'Approve Booking' : 'Reject Booking'}
            </DialogTitle>
            <DialogDescription>
              {selectedBooking &&
                `${getAmenityName(selectedBooking)} · ${selectedBooking.booking_date} ${selectedBooking.start_time}–${selectedBooking.end_time} · Flat ${selectedBooking.flat_no}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-notes">Admin Notes (optional)</Label>
              <Textarea
                id="admin-notes"
                placeholder="Add a note for the resident..."
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
              />
            </div>
            <Button
              className={
                reviewAction === 'approved'
                  ? 'w-full bg-green-600 hover:bg-green-700'
                  : 'w-full bg-red-600 hover:bg-red-700'
              }
              onClick={handleReview}
              disabled={submitting}
            >
              {submitting
                ? 'Submitting...'
                : reviewAction === 'approved'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
