'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAmenities } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Amenity, AvailabilitySlot } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ArrowLeft,
  CalendarClock,
  Loader2,
  CheckCircle2,
  XCircle,
  Wallet,
  Ban,
} from 'lucide-react';

const MAX_ATTENDEES = 50;

export default function NewBookingPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const { getAmenities, getSchedule, createBooking, loading } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [selectedAmenityId, setSelectedAmenityId] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>('');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);
  const [isBlackout, setIsBlackout] = useState(false);
  const [isAmenityInactive, setIsAmenityInactive] = useState(false);
  const [purpose, setPurpose] = useState('');
  const [attendeeCount, setAttendeeCount] = useState<string>('1');
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const loadAmenities = async () => {
      try {
        const response = await getAmenities(false);
        setAmenities(response.data);
        const preselected = searchParams.get('amenityId');
        if (preselected && response.data.some((a) => a._id === preselected)) {
          setSelectedAmenityId(preselected);
        } else if (response.data.length > 0) {
          setSelectedAmenityId(response.data[0]._id);
        }
      } catch (error: unknown) {
        const err = error as Error;
        toast({ title: 'Error', description: err.message, variant: 'destructive' });
      }
    };
    loadAmenities();
  }, [getAmenities, searchParams, toast]);

  const selectedAmenity = amenities.find((a) => a._id === selectedAmenityId) || null;

  const fetchSlots = useCallback(async () => {
    if (!selectedAmenityId || !bookingDate) {
      setSlots([]);
      setIsBlackout(false);
      return;
    }
    setSlotsLoading(true);
    setSelectedSlot(null);
    try {
      const response = await getSchedule(selectedAmenityId, bookingDate);
      setSlots(response.data.remaining_capacity_by_slot);
      setIsBlackout(response.data.blackout);
      setIsAmenityInactive(!response.data.is_active);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
      setSlots([]);
      setIsBlackout(false);
    } finally {
      setSlotsLoading(false);
    }
  }, [selectedAmenityId, bookingDate, getSchedule, toast]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  const cannotBook = isBlackout || isAmenityInactive;

  const handleSubmit = async () => {
    if (cannotBook) {
      toast({ title: 'Unavailable', description: 'This amenity cannot be booked for the selected date', variant: 'destructive' });
      return;
    }
    if (!selectedAmenityId || !bookingDate || !selectedSlot) {
      toast({ title: 'Missing details', description: 'Please select an amenity, date and time slot', variant: 'destructive' });
      return;
    }
    if (!purpose.trim()) {
      toast({ title: 'Missing details', description: 'Purpose is required', variant: 'destructive' });
      return;
    }
    const attendees = parseInt(attendeeCount, 10);
    if (!Number.isInteger(attendees) || attendees < 1) {
      toast({ title: 'Invalid attendees', description: 'Attendee count must be at least 1', variant: 'destructive' });
      return;
    }
    if (attendees > MAX_ATTENDEES) {
      toast({ title: 'Invalid attendees', description: `Attendee count cannot exceed ${MAX_ATTENDEES}`, variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const result = await createBooking({
        amenity_id: selectedAmenityId,
        booking_date: bookingDate,
        start_time: selectedSlot.start_time,
        end_time: selectedSlot.end_time,
        purpose: purpose.trim(),
        attendee_count: attendees,
      });
      toast({
        title: 'Booking Submitted',
        description: result.message || 'Your booking request is pending approval',
      });
      router.push('/amenities/my-bookings');
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Booking Failed', description: err.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <Link href="/amenities">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">New Booking</h1>
          <p className="text-gray-600 mt-1">Reserve a society amenity</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-blue-600" />
            Booking Details
          </CardTitle>
          <CardDescription>
            Bookings are submitted as pending and require manager/admin approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="amenity">Amenity *</Label>
            <Select value={selectedAmenityId} onValueChange={setSelectedAmenityId}>
              <SelectTrigger id="amenity">
                <SelectValue placeholder="Select an amenity" />
              </SelectTrigger>
              <SelectContent>
                {amenities.map((a) => (
                  <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Date *</Label>
              <Input
                id="date"
                type="date"
                min={today}
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="attendees">Attendee Count *</Label>
              <Input
                id="attendees"
                type="number"
                min={1}
                max={MAX_ATTENDEES}
                step={1}
                value={attendeeCount}
                onChange={(e) => setAttendeeCount(e.target.value)}
              />
            </div>
          </div>

          {selectedAmenity && (
            <div className="rounded-lg bg-slate-50 p-4 text-sm space-y-1">
              <p className="text-gray-700"><span className="text-gray-500">Location:</span> {selectedAmenity.location}</p>
              <p className="text-gray-700"><span className="text-gray-500">Hours:</span> {selectedAmenity.open_time} - {selectedAmenity.close_time} ({selectedAmenity.slot_duration_minutes} min slots)</p>
              <p className="text-gray-700 flex items-center gap-1">
                <Wallet className="h-4 w-4 text-gray-400" />
                Deposit {formatCurrency(selectedAmenity.deposit_amount)}
                {selectedAmenity.usage_fee > 0 && ` · Usage fee ${formatCurrency(selectedAmenity.usage_fee)}`}
              </p>
            </div>
          )}

          {bookingDate && isBlackout && (
            <Alert variant="destructive">
              <Ban className="h-4 w-4" />
              <AlertDescription>
                This amenity is unavailable (blackout day) on {bookingDate}. Please choose another date.
              </AlertDescription>
            </Alert>
          )}

          {bookingDate && isAmenityInactive && !isBlackout && (
            <Alert variant="destructive">
              <Ban className="h-4 w-4" />
              <AlertDescription>
                This amenity is currently inactive and cannot be booked.
              </AlertDescription>
            </Alert>
          )}

          {bookingDate && selectedAmenityId && !cannotBook && (
            <div className="space-y-2">
              <Label>Available Slots *</Label>
              {slotsLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : slots.length === 0 ? (
                <p className="text-sm text-gray-500 py-2">No slots available for the selected date.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {slots.map((slot) => {
                    const isSelected = selectedSlot?.start_time === slot.start_time;
                    const isFull = slot.remaining === 0;
                    return (
                      <button
                        key={slot.start_time}
                        type="button"
                        disabled={isFull}
                        onClick={() => setSelectedSlot(slot)}
                        className={`p-3 rounded-lg border text-sm text-left transition-all ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/20'
                            : isFull
                            ? 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
                            : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50/50'
                        }`}
                      >
                        <p className="font-medium">{slot.start_time} - {slot.end_time}</p>
                        <p className={`text-xs mt-1 flex items-center gap-1 ${isFull ? 'text-red-500' : 'text-green-600'}`}>
                          {isFull ? (
                            <><XCircle className="h-3 w-3" /> Full</>
                          ) : (
                            <><CheckCircle2 className="h-3 w-3" /> {slot.remaining} left</>
                          )}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="purpose">Purpose *</Label>
            <Textarea
              id="purpose"
              placeholder="Briefly describe the purpose of your booking..."
              rows={3}
              maxLength={200}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            />
            <p className="text-xs text-gray-500">{purpose.length}/200 characters</p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Link href="/amenities">
          <Button variant="outline">Cancel</Button>
        </Link>
        <Button onClick={handleSubmit} disabled={submitting || loading || cannotBook}>
          {(submitting || loading) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Submit Booking
        </Button>
      </div>
    </div>
  );
}
