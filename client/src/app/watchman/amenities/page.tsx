'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAmenities, TodayBooking } from '@/hooks/useAmenities';
import { CalendarCheck, RefreshCw, MapPin, Users } from 'lucide-react';

export default function WatchmanAmenitiesPage() {
  const { getTodayBookings } = useAmenities();

  const [bookings, setBookings] = useState<TodayBooking[]>([]);
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getTodayBookings();
      setBookings(response.data);
      setDate(response.date);
    } catch (error) {
      console.error("Failed to fetch today's amenity bookings:", error);
    } finally {
      setLoading(false);
    }
  }, [getTodayBookings]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-blue-600" /> Today's Amenity Bookings
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={fetchBookings} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
          {date && <p className="text-sm text-gray-500">{date}</p>}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse h-20 bg-gray-100 rounded-lg"></div>
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <span className="text-3xl mb-2 block">📅</span>
              <p>No approved amenity bookings today</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((booking) => (
                <div
                  key={booking.booking_id}
                  className="p-3 bg-gray-50 rounded-lg space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{booking.amenity_name}</p>
                    <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                      {booking.start_time} – {booking.end_time}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500">
                    <span>
                      {booking.resident_name} · Flat {booking.flat_no}
                    </span>
                    {booking.amenity_location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {booking.amenity_location}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {booking.attendee_count}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">{booking.purpose}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
