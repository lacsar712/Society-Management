'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAmenities } from '@/hooks/useAmenities';
import { useToast } from '@/hooks/use-toast';
import { Amenity } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  CalendarClock,
  MapPin,
  Users,
  Clock,
  Wallet,
  Plus,
  RefreshCw,
  Loader2,
  CalendarCheck,
  Building2,
} from 'lucide-react';

export default function AmenitiesPage() {
  const { toast } = useToast();
  const { getAmenities } = useAmenities();
  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    fetchAmenities();
  }, []);

  const fetchAmenities = async () => {
    setDataLoading(true);
    try {
      const response = await getAmenities(false);
      setAmenities(response.data);
    } catch (error: unknown) {
      const err = error as Error;
      toast({
        title: 'Error',
        description: err.message || 'Failed to fetch amenities',
        variant: 'destructive',
      });
    } finally {
      setDataLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Amenities</h1>
          <p className="text-gray-600 mt-1">Browse and book society facilities</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchAmenities} disabled={dataLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${dataLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link href="/amenities/my-bookings">
            <Button variant="outline">
              <CalendarCheck className="h-4 w-4 mr-2" />
              My Bookings
            </Button>
          </Link>
        </div>
      </div>

      {dataLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : amenities.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No Amenities Available</h3>
            <p className="text-gray-600 mt-1">No facilities are currently open for booking.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {amenities.map((amenity) => (
            <Card key={amenity._id} className="overflow-hidden flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <CalendarClock className="h-5 w-5 text-blue-600" />
                    {amenity.name}
                  </CardTitle>
                  <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
                </div>
                {amenity.description && (
                  <CardDescription className="line-clamp-2">{amenity.description}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="space-y-3 text-sm flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-gray-600">
                  <MapPin className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span>{amenity.location}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Clock className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span>{amenity.open_time} - {amenity.close_time} ({amenity.slot_duration_minutes} min slots)</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Users className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span>Capacity: {amenity.capacity} booking{amenity.capacity > 1 ? 's' : ''} per slot</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <Wallet className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span>
                    Deposit {formatCurrency(amenity.deposit_amount)}
                    {amenity.usage_fee > 0 && ` · Usage ${formatCurrency(amenity.usage_fee)}`}
                  </span>
                </div>
                <div className="pt-2 mt-auto">
                  <Link href={`/amenities/new?amenityId=${amenity._id}`}>
                    <Button className="w-full">
                      <Plus className="h-4 w-4 mr-2" />
                      Book Now
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
