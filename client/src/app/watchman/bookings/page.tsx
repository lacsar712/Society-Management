'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAmenities } from '@/hooks/useAmenities';
import { TodayBooking } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CalendarCheck, Loader2, RefreshCw, MapPin, Users, Clock } from 'lucide-react';

export default function WatchmanBookingsPage() {
  const { getTodayBookings } = useAmenities();
  const [bookings, setBookings] = useState<TodayBooking[]>([]);
  const [date, setDate] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getTodayBookings();
      setBookings(response.data);
      setDate(response.meta.date);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [getTodayBookings]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Today&apos;s Bookings</h1>
          <p className="text-sm text-gray-500">{date ? `Approved reservations for ${date}` : 'Loading...'}</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchBookings} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : bookings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarCheck className="h-12 w-12 mx-auto text-gray-400 mb-3" />
            <p className="text-gray-600 font-medium">No approved bookings today</p>
            <p className="text-gray-400 text-sm mt-1">Approved amenity reservations will appear here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p className="text-sm text-gray-500">{bookings.length} booking{bookings.length !== 1 ? 's' : ''} today</p>
            <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>
          </div>
          {bookings.map((booking) => (
            <Card key={booking.booking_id} className="border-l-4 border-l-green-500">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-gray-900">{booking.amenity_name}</h3>
                    {booking.location && (
                      <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" /> {booking.location}
                      </p>
                    )}
                  </div>
                  <Badge variant="outline" className="font-mono">Flat {booking.flat_no}</Badge>
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Clock className="h-4 w-4 text-gray-400" />
                  <span className="font-medium">{booking.start_time} - {booking.end_time}</span>
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Users className="h-4 w-4 text-gray-400" />
                  <span>{booking.resident_name} · {booking.attendee_count} attendee{booking.attendee_count !== 1 ? 's' : ''}</span>
                </div>

                {booking.purpose && (
                  <div className="rounded-md bg-gray-50 p-2.5 text-sm text-gray-600">
                    <span className="text-gray-400 text-xs uppercase tracking-wide">Purpose</span>
                    <p className="mt-0.5">{booking.purpose}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
