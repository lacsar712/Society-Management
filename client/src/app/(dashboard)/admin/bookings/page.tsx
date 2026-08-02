'use client';

import { useState, useEffect } from 'react';
import { useAmenities, AmenityBooking, Amenity, BookingUser } from '@/hooks/useAmenities';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { CalendarClock } from 'lucide-react';

export default function AdminBookingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { getAmenities, getAllBookings, reviewBooking, cancelBooking, markRefunded, completeBooking } = useAmenities();

  const isManager = user?.role === 'manager';

  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [stats, setStats] = useState({ pending: 0, approved: 0, rejected: 0, cancelled: 0, completed: 0 });
  const [pagination, setPagination] = useState({ current: 1, pages: 1, total: 0 });

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [amenityFilter, setAmenityFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [dataLoading, setDataLoading] = useState(true);

  // Review dialog
  const [selected, setSelected] = useState<AmenityBooking | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await getAmenities(true);
        setAmenities(res.data);
      } catch {
        // filter list is optional; ignore
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchBookings(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, amenityFilter, dateFilter]);

  const fetchBookings = async (page: number) => {
    setDataLoading(true);
    try {
      const res = await getAllBookings(page, 10, {
        status: statusFilter === 'all' ? undefined : statusFilter,
        amenity_id: amenityFilter === 'all' ? undefined : amenityFilter,
        date: dateFilter || undefined,
      });
      setBookings(res.data);
      setStats(res.stats);
      setPagination(res.pagination);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setDataLoading(false);
    }
  };

  const openReview = (b: AmenityBooking) => {
    setSelected(b);
    setAdminNotes(b.admin_notes || '');
    setReviewOpen(true);
  };

  const handleReview = async (status: 'approved' | 'rejected') => {
    if (!selected) return;
    setActionLoading(true);
    try {
      await reviewBooking(selected._id, status, adminNotes);
      toast({ title: `Booking ${status}` });
      setReviewOpen(false);
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({ title: 'Review failed', description: error.message, variant: 'destructive' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async (b: AmenityBooking) => {
    setActionLoading(true);
    try {
      await cancelBooking(b._id);
      toast({ title: 'Booking cancelled' });
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({ title: 'Cancel failed', description: error.message, variant: 'destructive' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkRefunded = async (b: AmenityBooking) => {
    setActionLoading(true);
    try {
      await markRefunded(b._id);
      toast({ title: 'Marked as refunded' });
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({ title: 'Failed', description: error.message, variant: 'destructive' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleComplete = async (b: AmenityBooking) => {
    setActionLoading(true);
    try {
      await completeBooking(b._id);
      toast({ title: 'Booking completed' });
      fetchBookings(pagination.current);
    } catch (error: any) {
      toast({ title: 'Failed to complete', description: error.message, variant: 'destructive' });
    } finally {
      setActionLoading(false);
    }
  };

  const amenityName = (b: AmenityBooking) => (typeof b.amenity_id === 'object' ? (b.amenity_id as Amenity).name : '—');
  const residentName = (b: AmenityBooking) => (typeof b.user_id === 'object' ? (b.user_id as BookingUser).name : '—');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Amenity Bookings</h1>
        <p className="text-gray-600 mt-1">Review and manage all resident bookings</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {(['pending', 'approved', 'rejected', 'cancelled', 'completed'] as const).map((k) => (
          <Card key={k} className="border-0 shadow-sm">
            <CardContent className="pt-6">
              <p className="text-sm text-gray-500 capitalize">{k}</p>
              <p className="text-2xl font-bold">{stats[k]}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-blue-600" /> Bookings
          </CardTitle>
          <div className="flex flex-wrap gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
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
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Amenity" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Amenities</SelectItem>
                {amenities.map((a) => (
                  <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="w-[170px]" />
            {dateFilter && (
              <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>Clear date</Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {dataLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (<div key={i} className="animate-pulse h-12 bg-gray-200 rounded" />))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-12 text-gray-500">No bookings match these filters.</div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Resident</TableHead>
                      <TableHead>Flat</TableHead>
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
                        <TableCell className="font-medium">{residentName(b)}</TableCell>
                        <TableCell><Badge variant="outline">{b.flat_no}</Badge></TableCell>
                        <TableCell>{amenityName(b)}</TableCell>
                        <TableCell>{b.booking_date}</TableCell>
                        <TableCell>{b.start_time}–{b.end_time}</TableCell>
                        <TableCell>{formatPaise(b.total_amount)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {getBookingStatusBadge(b.status)}
                            {b.is_on_blackout && (
                              <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Blackout</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {b.refund_status === 'not_applicable' ? (
                            <span className="text-sm text-gray-400">—</span>
                          ) : (
                            <div className="space-y-1">
                              {getRefundBadge(b.refund_status)}
                              <div className="text-xs text-gray-500">
                                {formatPaise(b.refund_deposit_amount + b.refund_usage_fee)}
                                {b.penalty_amount > 0 && ` · Penalty ${formatPaise(b.penalty_amount)}`}
                              </div>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="space-x-2 whitespace-nowrap">
                          {b.status === 'pending' && (
                            <Button variant="outline" size="sm" onClick={() => openReview(b)}>Review</Button>
                          )}
                          {b.status === 'approved' && (
                            <Button variant="outline" size="sm" onClick={() => handleComplete(b)} disabled={actionLoading}>Complete</Button>
                          )}
                          {(b.status === 'pending' || b.status === 'approved') && (
                            <Button variant="ghost" size="sm" onClick={() => handleCancel(b)} disabled={actionLoading}>Cancel</Button>
                          )}
                          {isManager && b.refund_status === 'pending_refund' && (
                            <Button variant="outline" size="sm" onClick={() => handleMarkRefunded(b)} disabled={actionLoading}>Mark Refunded</Button>
                          )}
                          {b.status !== 'pending' && b.status !== 'approved' && b.refund_status !== 'pending_refund' && (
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
                    Showing {(pagination.current - 1) * 10 + 1} to {Math.min(pagination.current * 10, pagination.total)} of {pagination.total}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={pagination.current === 1} onClick={() => fetchBookings(pagination.current - 1)}>Previous</Button>
                    <Button variant="outline" size="sm" disabled={pagination.current === pagination.pages} onClick={() => fetchBookings(pagination.current + 1)}>Next</Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Review Dialog */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Review Booking</DialogTitle>
            <DialogDescription>Approve or reject this booking request.</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Resident</span><span className="font-medium">{residentName(selected)} (Flat {selected.flat_no})</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Amenity</span><span>{amenityName(selected)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Date</span><span>{selected.booking_date}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Time</span><span>{selected.start_time}–{selected.end_time}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Attendees</span><span>{selected.attendee_count}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Total</span><span className="font-medium">{formatPaise(selected.total_amount)}</span></div>
              </div>
              <div>
                <Label className="text-gray-500">Purpose</Label>
                <p className="mt-1 text-gray-900 bg-white p-3 rounded-lg border text-sm">{selected.purpose}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Admin Notes (optional)</Label>
                <Textarea id="notes" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} rows={3} placeholder="Reason for approval/rejection" />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => handleReview('rejected')} disabled={actionLoading} className="border-red-200 text-red-700 hover:bg-red-50">
              Reject
            </Button>
            <Button onClick={() => handleReview('approved')} disabled={actionLoading} className="bg-green-600 hover:bg-green-700">
              {actionLoading ? 'Saving...' : 'Approve'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
