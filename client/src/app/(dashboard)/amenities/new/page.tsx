'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAmenities, Amenity, AmenitySchedule } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { cn } from '@/lib/utils';
import { formatPaise } from '@/lib/utils';
import { MapPin, Users, Clock } from 'lucide-react';

// Resident booking flow: pick amenity -> date -> schedule-driven slot -> submit.
// The available slots come from GET /amenities/:id/schedule so full or blackout
// slots are disabled up-front instead of relying on a backend error.
export default function NewBookingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { getAmenities, getAmenitySchedule, createBooking } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [amenityId, setAmenityId] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>('');
  const [schedule, setSchedule] = useState<AmenitySchedule | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ start: string; end: string } | null>(null);
  const [purpose, setPurpose] = useState('');
  const [attendeeCount, setAttendeeCount] = useState('1');

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    (async () => {
      try {
        const res = await getAmenities(false);
        setAmenities(res.data);
      } catch (error: any) {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
      } finally {
        setLoadingList(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedAmenity = useMemo(
    () => amenities.find((a) => a._id === amenityId) || null,
    [amenities, amenityId]
  );

  // Load the day schedule whenever amenity + date are both chosen
  useEffect(() => {
    setSelectedSlot(null);
    setSchedule(null);
    if (!amenityId || !bookingDate) return;

    let cancelled = false;
    (async () => {
      setLoadingSchedule(true);
      try {
        const res = await getAmenitySchedule(amenityId, bookingDate);
        if (!cancelled) setSchedule(res.data);
      } catch (error: any) {
        if (!cancelled) toast({ title: 'Error', description: error.message, variant: 'destructive' });
      } finally {
        if (!cancelled) setLoadingSchedule(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amenityId, bookingDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!amenityId) return toast({ title: 'Select an amenity', variant: 'destructive' });
    if (!bookingDate) return toast({ title: 'Select a date', variant: 'destructive' });
    if (!selectedSlot) return toast({ title: 'Select a time slot', variant: 'destructive' });
    if (!purpose.trim()) return toast({ title: 'Purpose is required', variant: 'destructive' });

    const attendees = parseInt(attendeeCount, 10);
    if (isNaN(attendees) || attendees < 1) {
      return toast({ title: 'Attendee count must be at least 1', variant: 'destructive' });
    }
    if (attendees > 50) {
      return toast({ title: 'Attendee count cannot exceed 50', variant: 'destructive' });
    }

    setSubmitting(true);
    try {
      await createBooking({
        amenity_id: amenityId,
        booking_date: bookingDate,
        start_time: selectedSlot.start,
        end_time: selectedSlot.end,
        purpose: purpose.trim(),
        attendee_count: attendees,
      });
      toast({ title: 'Booking submitted!', description: 'Your booking is pending approval.' });
      router.push('/amenities');
    } catch (error: any) {
      toast({ title: 'Booking failed', description: error.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/amenities">
          <Button variant="ghost" size="sm">← Back</Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">New Booking</h1>
          <p className="text-gray-600 mt-1">Reserve a community amenity</p>
        </div>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Booking Details</CardTitle>
          <CardDescription>Select an amenity and date, then pick an available time slot.</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingList ? (
            <div className="animate-pulse space-y-4">
              <div className="h-10 bg-gray-200 rounded" />
              <div className="h-10 bg-gray-200 rounded" />
            </div>
          ) : amenities.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No amenities are available for booking right now.</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Amenity */}
              <div className="space-y-2">
                <Label>Amenity <span className="text-red-500">*</span></Label>
                <Select value={amenityId} onValueChange={setAmenityId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an amenity" />
                  </SelectTrigger>
                  <SelectContent>
                    {amenities.map((a) => (
                      <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Amenity info */}
              {selectedAmenity && (
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 space-y-2 text-sm text-gray-700">
                  <div className="flex items-center gap-2"><MapPin className="w-4 h-4 text-blue-600" /> {selectedAmenity.location}</div>
                  <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-blue-600" /> Open {selectedAmenity.open_time}–{selectedAmenity.close_time} · {selectedAmenity.slot_duration_minutes} min slots</div>
                  <div className="flex items-center gap-2"><Users className="w-4 h-4 text-blue-600" /> Capacity {selectedAmenity.capacity} per slot</div>
                  <div className="pt-1 border-t border-blue-100 mt-2">
                    Deposit: <strong>{formatPaise(selectedAmenity.deposit_amount)}</strong> · Usage fee: <strong>{formatPaise(selectedAmenity.usage_fee)}</strong> · Total: <strong>{formatPaise(selectedAmenity.deposit_amount + selectedAmenity.usage_fee)}</strong>
                  </div>
                </div>
              )}

              {/* Date */}
              <div className="space-y-2">
                <Label htmlFor="date">Date <span className="text-red-500">*</span></Label>
                <Input
                  id="date"
                  type="date"
                  min={today}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </div>

              {/* Slots grid (schedule-driven) */}
              <div className="space-y-2">
                <Label>Time Slot <span className="text-red-500">*</span></Label>
                {!amenityId || !bookingDate ? (
                  <p className="text-sm text-gray-500">Select an amenity and date to see available slots.</p>
                ) : loadingSchedule ? (
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-10 bg-gray-200 rounded animate-pulse" />)}
                  </div>
                ) : schedule?.blackout ? (
                  <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg p-3">
                    This amenity is unavailable on {bookingDate} (blackout date). Please choose another date.
                  </div>
                ) : schedule && schedule.remaining_capacity_by_slot.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {schedule.remaining_capacity_by_slot.map((slot) => {
                      const full = slot.remaining <= 0;
                      const isSelected = selectedSlot?.start === slot.start_time && selectedSlot?.end === slot.end_time;
                      return (
                        <button
                          type="button"
                          key={`${slot.start_time}-${slot.end_time}`}
                          disabled={full}
                          onClick={() => setSelectedSlot({ start: slot.start_time, end: slot.end_time })}
                          className={cn(
                            'px-2 py-2 rounded-lg border text-sm transition-all text-center',
                            full
                              ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed line-through'
                              : isSelected
                                ? 'bg-blue-600 text-white border-blue-600 shadow'
                                : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400'
                          )}
                        >
                          <div>{slot.start_time}–{slot.end_time}</div>
                          <div className={cn('text-[10px] mt-0.5', full ? 'text-gray-400' : isSelected ? 'text-blue-100' : 'text-gray-400')}>
                            {full ? 'Full' : `${slot.remaining} left`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No slots available for this day.</p>
                )}
              </div>

              {/* Attendees */}
              <div className="space-y-2">
                <Label htmlFor="attendees">Attendee Count <span className="text-red-500">*</span></Label>
                <Input
                  id="attendees"
                  type="number"
                  min={1}
                  max={50}
                  value={attendeeCount}
                  onChange={(e) => setAttendeeCount(e.target.value)}
                />
                <p className="text-sm text-gray-500">Maximum 50 attendees.</p>
              </div>

              {/* Purpose */}
              <div className="space-y-2">
                <Label htmlFor="purpose">Purpose <span className="text-red-500">*</span></Label>
                <Textarea
                  id="purpose"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g. Birthday celebration for 15 guests"
                  rows={3}
                  maxLength={200}
                />
                <p className="text-sm text-gray-500">{purpose.length} / 200 characters</p>
              </div>

              <div className="flex gap-3">
                <Button type="submit" disabled={submitting} className="flex-1">
                  {submitting ? 'Submitting...' : 'Submit Booking'}
                </Button>
                <Link href="/amenities">
                  <Button type="button" variant="outline" disabled={submitting}>Cancel</Button>
                </Link>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
