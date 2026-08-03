'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useAmenities } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Amenity, AmenitySchedule } from '@/types';
import { Button } from '@/components/ui/button';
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
import { CalendarClock, Loader2, RefreshCw, Ban, Users } from 'lucide-react';

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function AdminSchedulePage() {
  const { toast } = useToast();
  const { getAmenities, getAmenitySchedule } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [amenityId, setAmenityId] = useState<string>('');
  const [date, setDate] = useState<string>(todayStr());
  const [schedule, setSchedule] = useState<AmenitySchedule | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  const fetchAmenities = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await getAmenities(true);
      setAmenities(res.data);
      if (res.data.length > 0 && !amenityId) {
        setAmenityId(res.data[0]._id);
      }
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setLoadingList(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { fetchAmenities(); }, [fetchAmenities]);

  const fetchSchedule = useCallback(async () => {
    if (!amenityId || !date) return;
    setLoadingSchedule(true);
    try {
      const res = await getAmenitySchedule(amenityId, date);
      setSchedule(res.data);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
      setSchedule(null);
    } finally {
      setLoadingSchedule(false);
    }
  }, [amenityId, date, getAmenitySchedule, toast]);

  useEffect(() => { fetchSchedule(); }, [fetchSchedule]);

  const totalCapacity = useMemo(
    () => schedule ? schedule.remaining_capacity_by_slot.length * schedule.capacity : 0,
    [schedule]
  );
  const totalRemaining = useMemo(
    () => schedule ? schedule.remaining_capacity_by_slot.reduce((s, slot) => s + slot.remaining_capacity, 0) : 0,
    [schedule]
  );
  const occupancyPct = totalCapacity === 0 ? 0 : Math.round(((totalCapacity - totalRemaining) / totalCapacity) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Daily Schedule</h1>
          <p className="text-gray-600 mt-1">View occupied slots and remaining capacity per amenity per day.</p>
        </div>
        <Button variant="outline" onClick={fetchSchedule} disabled={loadingSchedule}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loadingSchedule ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label>Amenity</Label>
              <Select value={amenityId} onValueChange={setAmenityId} disabled={loadingList}>
                <SelectTrigger><SelectValue placeholder="Select amenity" /></SelectTrigger>
                <SelectContent>
                  {amenities.map((a) => (
                    <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex items-end">
              <div className="w-full rounded-md border p-2 text-sm">
                <div className="text-gray-500">Day occupancy</div>
                <div className="font-semibold text-gray-900">
                  {schedule ? `${totalCapacity - totalRemaining}/${totalCapacity} slots booked (${occupancyPct}%)` : '—'}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {loadingSchedule ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : !schedule ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500">No schedule loaded.</CardContent>
        </Card>
      ) : schedule.blackout ? (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="py-8 flex items-center gap-3 text-amber-800">
            <Ban className="h-6 w-6" />
            <div>
              <p className="font-semibold">{schedule.name} is blocked on {schedule.date}</p>
              <p className="text-sm">This is a blackout day — no bookings can be created or approved.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Slot grid */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CalendarClock className="h-5 w-5 text-blue-600" />
                Slot availability
              </CardTitle>
              <CardDescription>
                {schedule.open_time} – {schedule.close_time} • {schedule.slot_duration_minutes}-min slots • capacity {schedule.capacity}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {schedule.remaining_capacity_by_slot.map((slot) => {
                  const full = slot.remaining_capacity === 0;
                  return (
                    <div
                      key={slot.start_time}
                      className={`rounded-lg border p-3 text-sm ${
                        full
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : slot.remaining_capacity < schedule.capacity
                            ? 'bg-amber-50 border-amber-200 text-amber-800'
                            : 'bg-green-50 border-green-200 text-green-800'
                      }`}
                    >
                      <div className="font-semibold">{slot.start_time}–{slot.end_time}</div>
                      <div className="text-xs mt-1">
                        {full
                          ? 'Fully booked'
                          : `${slot.remaining_capacity}/${schedule.capacity} remaining`}
                      </div>
                      {slot.occupied_count > 0 && (
                        <div className="text-xs mt-1 opacity-80">{slot.occupied_count} occupied</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Occupied list */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Bookings on this day</CardTitle>
              <CardDescription>{schedule.occupied.length} occupying (pending/approved)</CardDescription>
            </CardHeader>
            <CardContent>
              {schedule.occupied.length === 0 ? (
                <p className="text-sm text-gray-500 py-6 text-center">No bookings for this date.</p>
              ) : (
                <div className="space-y-2">
                  {schedule.occupied.map((o) => (
                    <div key={o.booking_id} className="rounded-lg border p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{o.start_time}–{o.end_time}</span>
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
                      <div className="text-gray-600 mt-1 flex items-center gap-1">
                        Flat <strong className="text-gray-900">{o.flat_no}</strong>
                        {o.resident_name && <span>• {o.resident_name}</span>}
                      </div>
                      <div className="text-gray-500 text-xs mt-1 flex items-center gap-1">
                        <Users className="h-3 w-3" /> {o.attendee_count} attendees
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
