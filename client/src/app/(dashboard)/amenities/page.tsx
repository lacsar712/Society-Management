'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAmenities, useAmenityBookings } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Amenity, AmenitySchedule, ScheduleSlot } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Building2,
  Trees,
  Dumbbell,
  MapPin,
  Users,
  Clock,
  CalendarDays,
  IndianRupee,
  Loader2,
  RefreshCw,
  Ban,
  CheckCircle2,
} from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/constants';
import Link from 'next/link';

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const amenityIcon = (name: string) => {
  const lower = name.toLowerCase();
  if (lower.includes('gym') || lower.includes('fitness')) return <Dumbbell className="h-6 w-6" />;
  if (lower.includes('roof') || lower.includes('garden') || lower.includes('park')) return <Trees className="h-6 w-6" />;
  return <Building2 className="h-6 w-6" />;
};

export default function AmenitiesPage() {
  const { toast } = useToast();
  const { getAmenities, getAmenitySchedule } = useAmenities();
  const { createBooking } = useAmenityBookings();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [loading, setLoading] = useState(true);

  // Booking dialog state
  const [bookingAmenity, setBookingAmenity] = useState<Amenity | null>(null);
  const [bookingDate, setBookingDate] = useState<string>(todayStr());
  const [schedule, setSchedule] = useState<AmenitySchedule | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<ScheduleSlot | null>(null);
  const [purpose, setPurpose] = useState('');
  const [attendeeCount, setAttendeeCount] = useState<number>(1);
  const [submitting, setSubmitting] = useState(false);

  const fetchAmenities = async () => {
    setLoading(true);
    try {
      const res = await getAmenities(false);
      setAmenities(res.data);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAmenities(); /* eslint-disable-next-line */ }, []);

  const fetchSchedule = useCallback(async (amenityId: string, date: string) => {
    setScheduleLoading(true);
    try {
      const res = await getAmenitySchedule(amenityId, date);
      setSchedule(res.data);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
      setSchedule(null);
    } finally {
      setScheduleLoading(false);
    }
  }, [getAmenitySchedule, toast]);

  const openBookingDialog = (a: Amenity) => {
    const today = todayStr();
    setBookingAmenity(a);
    setBookingDate(today);
    setSelectedSlot(null);
    setPurpose('');
    setAttendeeCount(1);
    setSchedule(null);
    fetchSchedule(a._id, today);
  };

  const closeDialog = () => {
    if (submitting) return;
    setBookingAmenity(null);
    setSchedule(null);
    setSelectedSlot(null);
  };

  // Re-fetch schedule when the date changes inside the dialog
  useEffect(() => {
    if (bookingAmenity && bookingDate) {
      setSelectedSlot(null);
      fetchSchedule(bookingAmenity._id, bookingDate);
    }
  }, [bookingAmenity, bookingDate, fetchSchedule]);

  const handleSubmit = async () => {
    if (!bookingAmenity || !selectedSlot) return;
    if (!bookingDate) {
      toast({ title: 'Missing date', description: 'Please select a date.', variant: 'destructive' });
      return;
    }
    if (!purpose.trim()) {
      toast({ title: 'Missing purpose', description: 'Purpose is required.', variant: 'destructive' });
      return;
    }
    if (attendeeCount < 1 || attendeeCount > 50) {
      toast({ title: 'Invalid attendees', description: 'Attendee count must be between 1 and 50.', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      await createBooking({
        amenity_id: bookingAmenity._id,
        booking_date: bookingDate,
        start_time: selectedSlot.start_time,
        end_time: selectedSlot.end_time,
        purpose: purpose.trim(),
        attendee_count: attendeeCount,
      });
      toast({ title: 'Booking submitted', description: 'Your request has been sent for approval.' });
      closeDialog();
    } catch (e: any) {
      toast({ title: 'Booking failed', description: e.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Amenities</h1>
          <p className="text-gray-600 mt-1">Book society facilities — clubhouse, rooftop, gym and more.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchAmenities} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button asChild>
            <Link href="/amenities/my-bookings">
              <CalendarDays className="h-4 w-4 mr-2" />
              My Bookings
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : amenities.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No amenities available</h3>
            <p className="text-gray-600 mt-1">Please check back later.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {amenities.map((a) => (
            <Card key={a._id} className="overflow-hidden flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-100 text-blue-600">
                      {amenityIcon(a.name)}
                    </div>
                    <div>
                      <CardTitle className="text-lg">{a.name}</CardTitle>
                      <CardDescription className="flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" /> {a.location}
                      </CardDescription>
                    </div>
                  </div>
                  {!a.is_active && <Badge variant="outline">Inactive</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 flex-1 flex flex-col">
                {a.description && (
                  <p className="text-sm text-gray-600 line-clamp-2">{a.description}</p>
                )}
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex items-center gap-2 text-gray-700">
                    <Users className="h-4 w-4 text-gray-400" />
                    Capacity: {a.capacity}
                  </div>
                  <div className="flex items-center gap-2 text-gray-700">
                    <Clock className="h-4 w-4 text-gray-400" />
                    {a.slot_duration_minutes} min
                  </div>
                  <div className="col-span-2 flex items-center gap-2 text-gray-700">
                    <CalendarDays className="h-4 w-4 text-gray-400" />
                    {a.open_time} – {a.close_time}
                  </div>
                  <div className="flex items-center gap-1 text-gray-700">
                    <IndianRupee className="h-4 w-4 text-gray-400" />
                    Deposit: {formatPaiseToRupees(a.deposit_amount)}
                  </div>
                  <div className="flex items-center gap-1 text-gray-700">
                    <IndianRupee className="h-4 w-4 text-gray-400" />
                    Fee: {formatPaiseToRupees(a.usage_fee)}
                  </div>
                </div>
                {a.blackout_dates && a.blackout_dates.length > 0 && (
                  <p className="text-xs text-amber-700 bg-amber-50 rounded px-2 py-1">
                    Blocked dates: {a.blackout_dates.slice(0, 3).join(', ')}{a.blackout_dates.length > 3 ? '…' : ''}
                  </p>
                )}
                <Button
                  className="mt-auto w-full"
                  onClick={() => openBookingDialog(a)}
                  disabled={!a.is_active}
                >
                  <CalendarDays className="h-4 w-4 mr-2" />
                  Book Now
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Booking Dialog */}
      <Dialog open={!!bookingAmenity} onOpenChange={(o) => { if (!o) closeDialog(); }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Book {bookingAmenity?.name}</DialogTitle>
            <DialogDescription>
              {bookingAmenity?.location} • Slots are {bookingAmenity?.slot_duration_minutes} minutes each (
              {bookingAmenity?.open_time} – {bookingAmenity?.close_time}).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="booking_date">Date *</Label>
                <Input
                  id="booking_date"
                  type="date"
                  min={todayStr()}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </div>
              <div>
                <Label>Selected slot</Label>
                <div className="h-9 flex items-center px-3 rounded-md border text-sm bg-slate-50">
                  {selectedSlot ? `${selectedSlot.start_time} – ${selectedSlot.end_time}` : 'Pick a slot below'}
                </div>
              </div>
            </div>

            {/* Slot grid */}
            <div>
              <Label>Available slots</Label>
              {scheduleLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : !schedule ? null : schedule.blackout ? (
                <div className="flex items-center gap-2 p-4 rounded-lg border border-amber-200 bg-amber-50 text-amber-800">
                  <Ban className="h-5 w-5" />
                  <span className="text-sm">This amenity is unavailable on {schedule.date} (blackout day). Please choose another date.</span>
                </div>
              ) : schedule.remaining_capacity_by_slot.length === 0 ? (
                <p className="text-sm text-gray-500 p-3">No slots configured for this day.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                  {schedule.remaining_capacity_by_slot.map((slot) => {
                    const isSelected = selectedSlot?.start_time === slot.start_time;
                    return (
                      <button
                        key={slot.start_time}
                        type="button"
                        disabled={!slot.is_available}
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-lg border p-2 text-sm transition-all ${
                          !slot.is_available
                            ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                            : isSelected
                              ? 'bg-blue-600 text-white border-blue-600 shadow'
                              : 'bg-white text-gray-800 border-slate-200 hover:border-blue-400'
                        }`}
                        title={
                          slot.is_available
                            ? `${slot.remaining_capacity} of ${schedule.capacity} remaining`
                            : 'No remaining capacity'
                        }
                      >
                        <div className="font-medium">{slot.start_time}</div>
                        <div className="text-xs opacity-80">
                          {slot.is_available
                            ? `${slot.remaining_capacity}/${schedule.capacity} left`
                            : 'Full'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {schedule && schedule.occupied.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-medium text-gray-600 mb-2 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Booked / pending on this day
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {schedule.occupied.map((o) => (
                      <Badge key={o.booking_id} variant="outline" className="text-xs">
                        {o.start_time}–{o.end_time} • Flat {o.flat_no} • {o.status}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="attendees">Attendees * (max 50)</Label>
              <Input
                id="attendees"
                type="number"
                min={1}
                max={50}
                value={attendeeCount}
                onChange={(e) => setAttendeeCount(parseInt(e.target.value || '1', 10))}
              />
            </div>

            <div>
              <Label htmlFor="purpose">Purpose *</Label>
              <Textarea
                id="purpose"
                placeholder="e.g., Family get-together, birthday party..."
                rows={3}
                maxLength={200}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
              <p className="text-xs text-gray-500 mt-1">{purpose.length}/200</p>
            </div>

            {bookingAmenity && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-600">Deposit (refundable)</span>
                  <span className="font-medium">{formatPaiseToRupees(bookingAmenity.deposit_amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Usage fee</span>
                  <span className="font-medium">{formatPaiseToRupees(bookingAmenity.usage_fee)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 mt-2">
                  <span className="text-gray-800 font-semibold">Total payable</span>
                  <span className="font-bold text-blue-700">
                    {formatPaiseToRupees(bookingAmenity.deposit_amount + bookingAmenity.usage_fee)}
                  </span>
                </div>
                <p className="text-xs text-gray-500 pt-1">All amounts are integer paise under the hood (₹1 = 100 paise).</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} disabled={submitting}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={submitting || !selectedSlot}>
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Submit Booking Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
