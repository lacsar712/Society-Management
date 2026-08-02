'use client';

import { useState, useEffect } from 'react';
import {
  useAmenities,
  Amenity,
  AmenityPayload,
  formatPaise,
  rupeesToPaise,
} from '@/hooks/useAmenities';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { AMENITY_SLOT_DURATIONS } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Pencil } from 'lucide-react';

interface FormState {
  name: string;
  description: string;
  location: string;
  capacity: string;
  slot_duration_minutes: string;
  open_time: string;
  close_time: string;
  deposit_rupees: string; // operator enters rupees; converted to paise before submit
  usage_fee_rupees: string;
  is_active: boolean;
  blackout_dates: string[];
}

const emptyForm: FormState = {
  name: '',
  description: '',
  location: '',
  capacity: '1',
  slot_duration_minutes: '60',
  open_time: '08:00',
  close_time: '22:00',
  deposit_rupees: '0',
  usage_fee_rupees: '0',
  is_active: true,
  blackout_dates: [],
};

export default function AdminAmenitiesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { getAmenities, createAmenity, updateAmenity } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAmenity, setEditingAmenity] = useState<Amenity | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [blackoutInput, setBlackoutInput] = useState('');

  const isManager = user?.role === 'manager';

  useEffect(() => {
    fetchAmenities();
  }, []);

  const fetchAmenities = async () => {
    setDataLoading(true);
    try {
      const response = await getAmenities(true);
      setAmenities(response.data);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to fetch amenities',
        variant: 'destructive',
      });
    } finally {
      setDataLoading(false);
    }
  };

  const openCreateDialog = () => {
    setEditingAmenity(null);
    setForm(emptyForm);
    setBlackoutInput('');
    setDialogOpen(true);
  };

  const openEditDialog = (amenity: Amenity) => {
    setEditingAmenity(amenity);
    setForm({
      name: amenity.name,
      description: amenity.description || '',
      location: amenity.location,
      capacity: String(amenity.capacity),
      slot_duration_minutes: String(amenity.slot_duration_minutes),
      open_time: amenity.open_time,
      close_time: amenity.close_time,
      deposit_rupees: (amenity.deposit_amount / 100).toFixed(2),
      usage_fee_rupees: (amenity.usage_fee / 100).toFixed(2),
      is_active: amenity.is_active,
      blackout_dates: amenity.blackout_dates || [],
    });
    setBlackoutInput('');
    setDialogOpen(true);
  };

  const addBlackoutDate = () => {
    if (!blackoutInput) return;
    if (form.blackout_dates.includes(blackoutInput)) {
      setBlackoutInput('');
      return;
    }
    setField('blackout_dates', [...form.blackout_dates, blackoutInput].sort());
    setBlackoutInput('');
  };

  const removeBlackoutDate = (date: string) => {
    setField('blackout_dates', form.blackout_dates.filter((d) => d !== date));
  };

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    // Client-side sanity checks; the API re-validates everything
    if (!form.name.trim() || !form.location.trim()) {
      toast({ title: 'Missing fields', description: 'Name and location are required', variant: 'destructive' });
      return;
    }
    const capacity = parseInt(form.capacity, 10);
    if (!Number.isInteger(capacity) || capacity < 1) {
      toast({ title: 'Invalid capacity', description: 'Capacity must be an integer of at least 1', variant: 'destructive' });
      return;
    }
    if (form.open_time >= form.close_time) {
      toast({ title: 'Invalid hours', description: 'Close time must be after open time', variant: 'destructive' });
      return;
    }
    const depositPaise = rupeesToPaise(form.deposit_rupees);
    const usageFeePaise = rupeesToPaise(form.usage_fee_rupees);
    if (depositPaise === null || usageFeePaise === null) {
      toast({ title: 'Invalid amounts', description: 'Deposit and usage fee must be valid non-negative amounts (₹)', variant: 'destructive' });
      return;
    }

    const payload: AmenityPayload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      location: form.location.trim(),
      capacity,
      slot_duration_minutes: parseInt(form.slot_duration_minutes, 10),
      open_time: form.open_time,
      close_time: form.close_time,
      deposit_amount: depositPaise,
      usage_fee: usageFeePaise,
      is_active: form.is_active,
      blackout_dates: form.blackout_dates,
    };

    setSubmitting(true);
    try {
      if (editingAmenity) {
        await updateAmenity(editingAmenity._id, payload);
        toast({ title: 'Amenity Updated', description: `${payload.name} has been updated.` });
      } else {
        await createAmenity(payload);
        toast({ title: 'Amenity Created', description: `${payload.name} is now available.` });
      }
      setDialogOpen(false);
      fetchAmenities();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to save amenity',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleActive = async (amenity: Amenity) => {
    try {
      await updateAmenity(amenity._id, { is_active: !amenity.is_active });
      toast({
        title: amenity.is_active ? 'Amenity Deactivated' : 'Amenity Activated',
        description: `${amenity.name} is now ${amenity.is_active ? 'unavailable' : 'available'} for booking.`,
      });
      fetchAmenities();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update amenity',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Manage Amenities</h1>
          <p className="text-gray-600 mt-1">Configure bookable society facilities</p>
        </div>
        {isManager && (
          <Button className="gap-2" onClick={openCreateDialog}>
            <Plus className="w-4 h-4" /> New Amenity
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Amenities</CardTitle>
        </CardHeader>
        <CardContent>
          {dataLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse flex items-center gap-4 p-4 border rounded-lg">
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : amenities.length === 0 ? (
            <div className="text-center py-12">
              <span className="text-5xl mb-4 block">🏛️</span>
              <h3 className="text-lg font-medium text-gray-900">No amenities configured</h3>
              <p className="text-gray-500 mt-1">Create your first bookable amenity.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Slot</TableHead>
                    <TableHead>Capacity</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Deposit</TableHead>
                    <TableHead>Status</TableHead>
                    {isManager && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {amenities.map((amenity) => (
                    <TableRow key={amenity._id}>
                      <TableCell className="font-medium">{amenity.name}</TableCell>
                      <TableCell>{amenity.location}</TableCell>
                      <TableCell>
                        {amenity.open_time} – {amenity.close_time}
                      </TableCell>
                      <TableCell>{amenity.slot_duration_minutes} min</TableCell>
                      <TableCell>{amenity.capacity}</TableCell>
                      <TableCell>{formatPaise(amenity.usage_fee)}</TableCell>
                      <TableCell>{formatPaise(amenity.deposit_amount)}</TableCell>
                      <TableCell>
                        {amenity.is_active ? (
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
                        ) : (
                          <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">Inactive</Badge>
                        )}
                      </TableCell>
                      {isManager && (
                        <TableCell>
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => openEditDialog(amenity)}>
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className={
                                amenity.is_active
                                  ? 'text-red-600 border-red-200 hover:bg-red-50'
                                  : 'text-green-600 border-green-200 hover:bg-green-50'
                              }
                              onClick={() => toggleActive(amenity)}
                            >
                              {amenity.is_active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingAmenity ? 'Edit Amenity' : 'New Amenity'}</DialogTitle>
            <DialogDescription>
              Money fields are entered in ₹ and stored in paise.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="amenity-name">Name</Label>
              <Input
                id="amenity-name"
                placeholder="e.g. Clubhouse"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="amenity-description">Description (optional)</Label>
              <Textarea
                id="amenity-description"
                maxLength={500}
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="amenity-location">Location</Label>
              <Input
                id="amenity-location"
                placeholder="e.g. Ground Floor, B Wing"
                value={form.location}
                onChange={(e) => setField('location', e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amenity-capacity">Capacity (concurrent bookings)</Label>
                <Input
                  id="amenity-capacity"
                  type="number"
                  min={1}
                  value={form.capacity}
                  onChange={(e) => setField('capacity', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Slot Duration</Label>
                <Select
                  value={form.slot_duration_minutes}
                  onValueChange={(v) => setField('slot_duration_minutes', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AMENITY_SLOT_DURATIONS.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d} minutes
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amenity-open">Open Time</Label>
                <Input
                  id="amenity-open"
                  type="time"
                  value={form.open_time}
                  onChange={(e) => setField('open_time', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="amenity-close">Close Time</Label>
                <Input
                  id="amenity-close"
                  type="time"
                  value={form.close_time}
                  onChange={(e) => setField('close_time', e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amenity-deposit">Deposit (₹)</Label>
                <Input
                  id="amenity-deposit"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.deposit_rupees}
                  onChange={(e) => setField('deposit_rupees', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="amenity-fee">Usage Fee (₹)</Label>
                <Input
                  id="amenity-fee"
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.usage_fee_rupees}
                  onChange={(e) => setField('usage_fee_rupees', e.target.value)}
                />
              </div>
            </div>

            {/* Blackout dates */}
            <div className="space-y-2">
              <Label htmlFor="blackout-date">Blackout Dates (amenity unavailable all day)</Label>
              <div className="flex gap-2">
                <Input
                  id="blackout-date"
                  type="date"
                  value={blackoutInput}
                  onChange={(e) => setBlackoutInput(e.target.value)}
                />
                <Button type="button" variant="outline" onClick={addBlackoutDate} disabled={!blackoutInput}>
                  Add
                </Button>
              </div>
              {form.blackout_dates.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {form.blackout_dates.map((date) => (
                    <span
                      key={date}
                      className="inline-flex items-center gap-1 bg-red-50 text-red-700 border border-red-100 rounded-full px-2.5 py-1 text-xs"
                    >
                      {date}
                      <button
                        type="button"
                        className="hover:text-red-900 font-bold"
                        onClick={() => removeBlackoutDate(date)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                id="amenity-active"
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300"
                checked={form.is_active}
                onChange={(e) => setField('is_active', e.target.checked)}
              />
              <Label htmlFor="amenity-active">Active (available for booking)</Label>
            </div>

            <Button className="w-full" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Saving...' : editingAmenity ? 'Save Changes' : 'Create Amenity'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
