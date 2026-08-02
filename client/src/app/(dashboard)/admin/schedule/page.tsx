'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAmenities } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Amenity, AmenitySchedule } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CalendarClock, Loader2, RefreshCw, Ban, Users, MapPin } from 'lucide-react';

export default function AdminSchedulePage() {
  const { toast } = useToast();
  const { getAmenities, getSchedule } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [selectedAmenityId, setSelectedAmenityId] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [schedule, setSchedule] = useState<AmenitySchedule | null>(null);
  const [loadingAmenities, setLoadingAmenities] = useState(true);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await getAmenities(true);
        setAmenities(response.data);
        if (response.data.length > 0) setSelectedAmenityId(response.data[0]._id);
      } catch (error: unknown) {
        const err = error as Error;
        toast({ title: 'Error', description: err.message, variant: 'destructive' });
      } finally {
        setLoadingAmenities(false);
      }
    };
    load();
  }, [getAmenities, toast]);

  const fetchSchedule = useCallback(async () => {
    if (!selectedAmenityId || !date) return;
    setLoadingSchedule(true);
    try {
      const response = await getSchedule(selectedAmenityId, date);
      setSchedule(response.data);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
      setSchedule(null);
    } finally {
      setLoadingSchedule(false);
    }
  }, [selectedAmenityId, date, getSchedule, toast]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Daily Schedule</h1>
          <p className="text-gray-600 mt-1">View occupied slots and remaining capacity per amenity</p>
        </div>
        <Button variant="outline" onClick={fetchSchedule} disabled={loadingSchedule}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loadingSchedule ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amenity">Amenity</Label>
              <Select value={selectedAmenityId} onValueChange={setSelectedAmenityId} disabled={loadingAmenities}>
                <SelectTrigger id="amenity">
                  <SelectValue placeholder="Select amenity" />
                </SelectTrigger>
                <SelectContent>
                  {amenities.map((a) => (
                    <SelectItem key={a._id} value={a._id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      {loadingSchedule ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : !schedule ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            Select an amenity and date to view the schedule.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CalendarClock className="h-5 w-5 text-blue-600" />
                {schedule.name} — {schedule.booking_date}
              </CardTitle>
              <CardDescription className="flex flex-wrap gap-x-4 gap-y-1">
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {amenities.find((a) => a._id === schedule.amenity_id)?.location}</span>
                <span>Hours: {schedule.open_time} - {schedule.close_time}</span>
                <span>Slot: {schedule.slot_duration_minutes} min</span>
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Capacity: {schedule.capacity}</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {schedule.blackout && (
                <Alert variant="destructive">
                  <Ban className="h-4 w-4" />
                  <AlertDescription>
                    This date is marked as a <strong>blackout day</strong>. No new bookings are allowed; all slots show zero remaining capacity.
                  </AlertDescription>
                </Alert>
              )}
              {!schedule.is_active && (
                <Alert variant="destructive">
                  <Ban className="h-4 w-4" />
                  <AlertDescription>This amenity is currently inactive.</AlertDescription>
                </Alert>
              )}

              {/* Remaining capacity by slot */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">Remaining Capacity by Slot</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {schedule.remaining_capacity_by_slot.map((slot) => {
                    const full = slot.remaining === 0;
                    return (
                      <div
                        key={slot.start_time}
                        className={`p-3 rounded-lg border text-center ${
                          full ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'
                        }`}
                      >
                        <p className="text-sm font-medium">{slot.start_time}</p>
                        <p className="text-xs text-gray-500">{slot.end_time}</p>
                        <p className={`text-sm font-bold mt-1 ${full ? 'text-red-600' : 'text-green-600'}`}>
                          {slot.remaining}/{slot.capacity}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Occupied segments */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Occupied Segments</CardTitle>
              <CardDescription>
                Pending and approved bookings occupying the facility on this date.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {schedule.occupied.length === 0 ? (
                <p className="py-8 text-center text-gray-500">No bookings for this date.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Time</TableHead>
                      <TableHead>Flat</TableHead>
                      <TableHead>Attendees</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schedule.occupied.map((seg) => (
                      <TableRow key={seg.booking_id}>
                        <TableCell className="font-medium">{seg.start_time} - {seg.end_time}</TableCell>
                        <TableCell>{seg.flat_no}</TableCell>
                        <TableCell>{seg.attendee_count}</TableCell>
                        <TableCell>
                          {seg.status === 'approved' ? (
                            <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>
                          ) : (
                            <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Pending</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
