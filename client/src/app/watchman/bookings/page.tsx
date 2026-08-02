'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useAmenities, TodayBooking } from '@/hooks/useAmenities';
import { CalendarClock, RefreshCw, MapPin, Users } from 'lucide-react';

// Read-only list of today's approved amenity bookings for the gate/front-desk.
// Watchman cannot create, approve or cancel anything here.
export default function WatchmanBookingsPage() {
  const { toast } = useToast();
  const { getTodayBookings } = useAmenities();

  const [bookings, setBookings] = useState<TodayBooking[]>([]);
  const [date, setDate] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const fetchToday = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTodayBookings();
      setBookings(res.data);
      setDate(res.date);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [getTodayBookings, toast]);

  useEffect(() => {
    fetchToday();
  }, [fetchToday]);

  return (
    <div className="space-y-4">
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-blue-600" /> Today&apos;s Bookings
              </CardTitle>
              <CardDescription>{date ? `Approved bookings for ${date}` : 'Approved bookings for today'}</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={fetchToday} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (<div key={i} className="animate-pulse h-20 bg-gray-100 rounded-lg" />))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <span className="text-3xl mb-2 block">📅</span>
              <p>No approved bookings for today</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div key={b._id} className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{b.amenity_name}</p>
                    <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                      {b.start_time}–{b.end_time}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mt-1">
                    <Badge variant="outline" className="text-xs">Flat {b.flat_no}</Badge>
                    <span>{b.resident_name}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {b.attendee_count}</span>
                  </div>
                  {b.amenity_location && (
                    <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {b.amenity_location}
                    </p>
                  )}
                  <p className="text-sm text-gray-600 mt-1">{b.purpose}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
