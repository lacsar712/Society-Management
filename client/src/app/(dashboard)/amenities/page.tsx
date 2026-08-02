'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  useAmenities,
  Amenity,
  AmenitySchedule,
  formatPaise,
} from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { MapPin, Users, Clock, CalendarPlus, CalendarCheck } from 'lucide-react';

// Today's date in local YYYY-MM-DD (min value for the date picker)
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function AmenitiesPage() {
  const { toast } = useToast();
  const { getAmenities, getAmenitySchedule, createBooking, loading } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [selectedAmenity, setSelectedAmenity] = useState<Amenity | null>(null);
  const [bookingDate, setBookingDate] = useState(todayStr());
  const [startTime, setStartTime] = useState('');
  const [purpose, setPurpose] = useState('');
  const [attendeeCount, setAttendeeCount] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [schedule, setSchedule] = useState<AmenitySchedule | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  useEffect(() => {
    fetchAmenities();
  }, []);

  // Load the day schedule whenever amenity or date changes inside the dialog
  useEffect(() => {
    if (!bookingDialogOpen || !selectedAmenity || !bookingDate) return;
    setSchedule(null);
    setStartTime('');
    setScheduleLoading(true);
    getAmenitySchedule(selectedAmenity._id, bookingDate)
      .then((res) => setSchedule(res.data))
      .catch((error: any) => {
        toast({
          title: 'Error',
          description: error.message || 'Failed to load schedule',
          variant: 'destructive',
        });
      })
      .finally(() => setScheduleLoading(false));
  }, [bookingDialogOpen, selectedAmenity, bookingDate]);

  const fetchAmenities = async () => {
    setDataLoading(true);
    try {
      const response = await getAmenities();
      setAmenities(response.data);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch amenities',
        variant: 'destructive',
      });
    } finally {
      setDataLoading(false);
    }
  };

  const openBookingDialog = (amenity: Amenity) => {
    setSelectedAmenity(amenity);
    setBookingDate(todayStr());
    setStartTime('');
    setPurpose('');
    setAttendeeCount('1');
    setSchedule(null);
    setBookingDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!selectedAmenity) return;

    const slot = schedule?.remaining_capacity_by_slot.find((s) => s.start_time === startTime);
    if (!bookingDate || !slot) {
      toast({ title: 'Missing fields', description: 'Please select a date and time slot', variant: 'destructive' });
      return;
    }
    if (!purpose.trim()) {
      toast({ title: 'Missing fields', description: 'Please enter the purpose of booking', variant: 'destructive' });
      return;
    }
    const attendees = parseInt(attendeeCount, 10);
    if (!Number.isInteger(attendees) || attendees < 1 || attendees > 50) {
      toast({ title: 'Invalid attendees', description: 'Attendee count must be between 1 and 50', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      await createBooking({
        amenity_id: selectedAmenity._id,
        booking_date: bookingDate,
        start_time: slot.start_time,
        end_time: slot.end_time,
        purpose: purpose.trim(),
        attendee_count: attendees,
      });
      toast({
        title: 'Booking Submitted',
        description: 'Your booking request is pending approval.',
      });
      setBookingDialogOpen(false);
    } catch (error: any) {
      toast({
        title: 'Booking Failed',
        description: error.message || 'Failed to create booking',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Amenities</h1>
          <p className="text-gray-600 mt-1">Book society facilities for your events</p>
        </div>
        <Link href="/amenities/my-bookings">
          <Button variant="outline" className="gap-2">
            <CalendarCheck className="w-4 h-4" /> My Bookings
          </Button>
        </Link>
      </div>

      {/* Amenity Cards */}
      {dataLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-5 bg-gray-200 rounded w-1/2"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              </CardHeader>
              <CardContent>
                <div className="h-20 bg-gray-200 rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : amenities.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <span className="text-5xl mb-4 block">🏛️</span>
            <h3 className="text-lg font-medium text-gray-900">No amenities available</h3>
            <p className="text-gray-500 mt-1">The society has not listed any bookable amenities yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {amenities.map((amenity) => (
            <Card key={amenity._id} className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-lg">{amenity.name}</CardTitle>
                <CardDescription className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {amenity.location}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col gap-3">
                {amenity.description && (
                  <p className="text-sm text-gray-600 line-clamp-3">{amenity.description}</p>
                )}
                <div className="space-y-1.5 text-sm text-gray-600">
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-400" />
                    {amenity.open_time} – {amenity.close_time} · {amenity.slot_duration_minutes} min slots
                  </p>
                  <p className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-gray-400" />
                    Up to {amenity.capacity} concurrent booking{amenity.capacity > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="text-sm">
                  <p className="text-gray-900">
                    Usage fee: <span className="font-semibold">{formatPaise(amenity.usage_fee)}</span>
                    <span className="text-gray-500"> · Deposit: {formatPaise(amenity.deposit_amount)}</span>
                  </p>
                </div>
                <Button
                  className="mt-auto gap-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
                  onClick={() => openBookingDialog(amenity)}
                >
                  <CalendarPlus className="w-4 h-4" /> Book Now
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Booking Dialog */}
      <Dialog open={bookingDialogOpen} onOpenChange={setBookingDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Book {selectedAmenity?.name}</DialogTitle>
            <DialogDescription>
              {selectedAmenity &&
                `${selectedAmenity.open_time} – ${selectedAmenity.close_time} · ${selectedAmenity.slot_duration_minutes} minute slots`}
            </DialogDescription>
          </DialogHeader>
          {selectedAmenity && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="booking-date">Date</Label>
                <Input
                  id="booking-date"
                  type="date"
                  min={todayStr()}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Start Time</Label>
                {scheduleLoading ? (
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="animate-pulse h-10 bg-gray-100 rounded-md"></div>
                    ))}
                  </div>
                ) : schedule?.blackout ? (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md p-3">
                    This amenity is not available on {bookingDate}. Please pick another date.
                  </p>
                ) : schedule ? (
                  <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                    {schedule.remaining_capacity_by_slot.map((slot) => {
                      const full = slot.remaining_capacity === 0;
                      const selected = startTime === slot.start_time;
                      return (
                        <button
                          key={slot.start_time}
                          type="button"
                          disabled={full}
                          onClick={() => setStartTime(slot.start_time)}
                          className={`rounded-md border px-2 py-2 text-sm transition-colors ${
                            selected
                              ? 'bg-blue-600 text-white border-blue-600'
                              : full
                                ? 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed line-through'
                                : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400'
                          }`}
                        >
                          {slot.start_time}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                {startTime && schedule && (
                  <p className="text-xs text-gray-500">
                    Selected: {startTime} –{' '}
                    {schedule.remaining_capacity_by_slot.find((s) => s.start_time === startTime)?.end_time}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="purpose">Purpose</Label>
                <Textarea
                  id="purpose"
                  placeholder="e.g. Birthday party, society meeting..."
                  maxLength={200}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="attendees">Number of Attendees</Label>
                <Input
                  id="attendees"
                  type="number"
                  min={1}
                  value={attendeeCount}
                  onChange={(e) => setAttendeeCount(e.target.value)}
                />
              </div>

              <div className="bg-slate-50 rounded-lg p-3 text-sm text-gray-700">
                <p>
                  Total payable:{' '}
                  <span className="font-semibold">
                    {formatPaise(selectedAmenity.deposit_amount + selectedAmenity.usage_fee)}
                  </span>
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  ({formatPaise(selectedAmenity.usage_fee)} usage fee + {formatPaise(selectedAmenity.deposit_amount)} refundable deposit)
                </p>
              </div>

              <Button className="w-full" onClick={handleSubmit} disabled={submitting || loading}>
                {submitting ? 'Submitting...' : 'Submit Booking Request'}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
