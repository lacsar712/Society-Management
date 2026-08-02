'use client';

import { useState, useEffect, useMemo } from 'react';
import { useAmenities, Amenity, AmenitySchedule } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CalendarRange, Ban } from 'lucide-react';

// Read-only day schedule board for managers/admins.
export default function AdminSchedulePage() {
  const { toast } = useToast();
  const { getAmenities, getAmenitySchedule } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [amenityId, setAmenityId] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [schedule, setSchedule] = useState<AmenitySchedule | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await getAmenities(true);
        setAmenities(res.data);
        if (res.data.length > 0) setAmenityId(res.data[0]._id);
      } catch (error: any) {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!amenityId || !date) { setSchedule(null); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await getAmenitySchedule(amenityId, date);
        if (!cancelled) setSchedule(res.data);
      } catch (error: any) {
        if (!cancelled) toast({ title: 'Error', description: error.message, variant: 'destructive' });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amenityId, date]);

  const amenityName = useMemo(
    () => amenities.find((a) => a._id === amenityId)?.name || '',
    [amenities, amenityId]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Amenity Schedule</h1>
        <p className="text-gray-600 mt-1">Read-only day view of occupancy and remaining capacity</p>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-blue-600" /> Select amenity & date
          </CardTitle>
          <div className="flex flex-wrap gap-4">
            <div className="space-y-1">
              <Label>Amenity</Label>
              <Select value={amenityId} onValueChange={setAmenityId}>
                <SelectTrigger className="w-[220px]"><SelectValue placeholder="Select amenity" /></SelectTrigger>
                <SelectContent>
                  {amenities.map((a) => (
                    <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-[180px]" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => <div key={i} className="h-16 bg-gray-200 rounded animate-pulse" />)}
            </div>
          ) : !schedule ? (
            <div className="text-center py-12 text-gray-500">Select an amenity and date.</div>
          ) : schedule.blackout ? (
            <div className="flex items-center gap-3 bg-red-50 border border-red-100 text-red-700 rounded-lg p-4">
              <Ban className="w-5 h-5" />
              <p><strong>{amenityName}</strong> is marked unavailable (blackout) on {schedule.date}. No slots are bookable.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-sm text-gray-500">
                {amenityName} · {schedule.open_time}–{schedule.close_time} · {schedule.slot_duration_minutes} min slots · capacity {schedule.capacity}
              </p>

              {/* Remaining capacity per slot */}
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Remaining capacity by slot</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {schedule.remaining_capacity_by_slot.map((s) => (
                    <div
                      key={`${s.start_time}-${s.end_time}`}
                      className={`rounded-lg border p-3 text-center ${s.remaining <= 0 ? 'bg-gray-50 border-gray-200' : 'bg-green-50 border-green-100'}`}
                    >
                      <div className="text-sm font-medium text-gray-900">{s.start_time}–{s.end_time}</div>
                      <div className={`text-xs mt-1 ${s.remaining <= 0 ? 'text-gray-400' : 'text-green-700'}`}>
                        {s.remaining <= 0 ? 'Full' : `${s.remaining} of ${schedule.capacity} left`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Occupied segments */}
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Occupied slots (pending / approved)</h3>
                {schedule.occupied_slots.length === 0 ? (
                  <p className="text-sm text-gray-500">No bookings for this day.</p>
                ) : (
                  <div className="space-y-2">
                    {schedule.occupied_slots.map((o) => (
                      <div key={o.booking_id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                        <div className="flex items-center gap-3">
                          <span className="font-medium">{o.start_time}–{o.end_time}</span>
                          <Badge variant="outline">Flat {o.flat_no}</Badge>
                          <span className="text-gray-500">{o.attendee_count} attendees</span>
                        </div>
                        {o.status === 'approved' ? (
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>
                        ) : (
                          <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Pending</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
