'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAmenityBookings } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AmenityBooking } from '@/types';
import { CalendarCheck, Clock, MapPin, Users, RefreshCw, Loader2, Ban } from 'lucide-react';

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatPrettyDate(d: string) {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });
}

const amenityName = (b: AmenityBooking): string =>
  typeof b.amenity_id === 'object' && b.amenity_id ? (b.amenity_id as any).name : 'Amenity';

const residentName = (b: AmenityBooking): string =>
  typeof b.user_id === 'object' && b.user_id ? (b.user_id as any).name || 'Resident' : 'Resident';

export default function WatchmanBookingsPage() {
  const { toast } = useToast();
  const { getTodayBookings } = useAmenityBookings();

  const [bookings, setBookings] = useState<AmenityBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [today] = useState<string>(todayStr());

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTodayBookings(today, 'approved');
      setBookings(res.data);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [getTodayBookings, today, toast]);

  useEffect(() => { fetchBookings(); }, [fetchBookings]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-blue-600" />
            Today&apos;s Facility Bookings
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">{formatPrettyDate(today)}</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchBookings} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card className="border-0 shadow-sm bg-blue-50/60">
        <CardContent className="pt-4 pb-4">
          <p className="text-sm text-gray-700">
            Showing <strong>{bookings.length}</strong> approved booking{bookings.length === 1 ? '' : 's'} for today.
            Walk-ins may be cross-checked against this list.
          </p>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : bookings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Ban className="h-10 w-10 mx-auto text-gray-300 mb-3" />
            <p className="text-gray-600 font-medium">No approved bookings for today</p>
            <p className="text-gray-400 text-sm mt-1">Pull to refresh if a resident just received approval.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <Card key={b._id} className="border-0 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-semibold text-gray-900">{amenityName(b)}</h2>
                      <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-y-1 text-sm text-gray-700">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-gray-400" />
                        <span className="font-semibold">{b.start_time} – {b.end_time}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-gray-400" />
                        Flat {b.flat_no}
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2">
                        <Users className="h-4 w-4 text-gray-400" />
                        {residentName(b)} • {b.attendee_count} attendee{b.attendee_count === 1 ? '' : 's'}
                      </div>
                    </div>
                    {b.purpose && (
                      <p className="text-sm text-gray-600 mt-2 border-t pt-2">
                        <span className="text-gray-400">Purpose: </span>{b.purpose}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
