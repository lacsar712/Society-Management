'use client';

import { useState, useEffect } from 'react';
import { useAmenities, AmenityFormData } from '@/hooks/useAmenities';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Amenity } from '@/types';
import { formatCurrency, yuanToFen, fenToYuanNumber } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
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
  DialogFooter,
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
import { Plus, RefreshCw, Loader2, Pencil, Building2 } from 'lucide-react';

interface AmenityFormState {
  name: string;
  description: string;
  location: string;
  capacity: string;
  slot_duration_minutes: '30' | '60' | '120';
  open_time: string;
  close_time: string;
  deposit_amount: string;
  usage_fee: string;
  is_active: boolean;
  blackout_dates: string;
}

const emptyForm: AmenityFormState = {
  name: '',
  description: '',
  location: '',
  capacity: '1',
  slot_duration_minutes: '60',
  open_time: '08:00',
  close_time: '22:00',
  deposit_amount: '0',
  usage_fee: '0',
  is_active: true,
  blackout_dates: '',
};

const DATE_LINE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const parseBlackoutDates = (text: string): { valid: boolean; dates?: string[]; error?: string } => {
  const dates = text
    .split(/[\n,]/)
    .map((d) => d.trim())
    .filter(Boolean);
  for (const d of dates) {
    if (!DATE_LINE_REGEX.test(d)) {
      return { valid: false, error: `Invalid blackout date: ${d}. Use YYYY-MM-DD, one per line.` };
    }
    const [y, m, day] = d.split('-').map(Number);
    const dt = new Date(y, m - 1, day);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== day) {
      return { valid: false, error: `Invalid calendar date: ${d}` };
    }
  }
  const unique = Array.from(new Set(dates));
  return { valid: true, dates: unique };
};

export default function AdminAmenitiesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { getAmenities, createAmenity, updateAmenity, loading } = useAmenities();

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AmenityFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const isManager = user?.role === 'manager';

  useEffect(() => {
    fetchAmenities();
  }, []);

  const fetchAmenities = async () => {
    setDataLoading(true);
    try {
      const response = await getAmenities(true);
      setAmenities(response.data);
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setDataLoading(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (amenity: Amenity) => {
    setEditingId(amenity._id);
    setForm({
      name: amenity.name,
      description: amenity.description || '',
      location: amenity.location,
      capacity: String(amenity.capacity),
      slot_duration_minutes: String(amenity.slot_duration_minutes) as '30' | '60' | '120',
      open_time: amenity.open_time,
      close_time: amenity.close_time,
      deposit_amount: String(fenToYuanNumber(amenity.deposit_amount)),
      usage_fee: String(fenToYuanNumber(amenity.usage_fee)),
      is_active: amenity.is_active,
      blackout_dates: (amenity.blackout_dates || []).join('\n'),
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.location.trim()) {
      toast({ title: 'Validation Error', description: 'Name and location are required', variant: 'destructive' });
      return;
    }
    const capacity = parseInt(form.capacity, 10);
    if (!Number.isInteger(capacity) || capacity < 1) {
      toast({ title: 'Validation Error', description: 'Capacity must be an integer >= 1', variant: 'destructive' });
      return;
    }

    const blackout = parseBlackoutDates(form.blackout_dates);
    if (!blackout.valid) {
      toast({ title: 'Invalid Blackout Dates', description: blackout.error, variant: 'destructive' });
      return;
    }

    const payload: AmenityFormData = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      location: form.location.trim(),
      capacity,
      slot_duration_minutes: Number(form.slot_duration_minutes) as 30 | 60 | 120,
      open_time: form.open_time,
      close_time: form.close_time,
      deposit_amount: yuanToFen(form.deposit_amount),
      usage_fee: yuanToFen(form.usage_fee),
      is_active: form.is_active,
      blackout_dates: blackout.dates,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateAmenity(editingId, payload);
        toast({ title: 'Updated', description: 'Amenity updated successfully' });
      } else {
        await createAmenity(payload);
        toast({ title: 'Created', description: 'Amenity created successfully' });
      }
      setDialogOpen(false);
      fetchAmenities();
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (amenity: Amenity) => {
    try {
      await updateAmenity(amenity._id, { is_active: !amenity.is_active });
      toast({ title: 'Updated', description: `Amenity ${amenity.is_active ? 'deactivated' : 'activated'}` });
      fetchAmenities();
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Amenity Management</h1>
          <p className="text-gray-600 mt-1">Create and manage bookable facilities</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchAmenities} disabled={dataLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${dataLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          {isManager && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Add Amenity
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {dataLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : amenities.length === 0 ? (
            <div className="py-12 text-center">
              <Building2 className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900">No Amenities</h3>
              <p className="text-gray-600 mt-1">No facilities have been created yet.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Slot</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Deposit / Usage</TableHead>
                  <TableHead>Status</TableHead>
                  {isManager && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {amenities.map((amenity) => (
                  <TableRow key={amenity._id}>
                    <TableCell className="font-medium">{amenity.name}</TableCell>
                    <TableCell>{amenity.location}</TableCell>
                    <TableCell>{amenity.open_time} - {amenity.close_time}</TableCell>
                    <TableCell>{amenity.slot_duration_minutes} min</TableCell>
                    <TableCell>{amenity.capacity}</TableCell>
                    <TableCell>
                      {formatCurrency(amenity.deposit_amount)} / {formatCurrency(amenity.usage_fee)}
                    </TableCell>
                    <TableCell>
                      {amenity.is_active ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
                      ) : (
                        <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">Inactive</Badge>
                      )}
                    </TableCell>
                    {isManager && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(amenity)}>
                            <Pencil className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className={amenity.is_active ? 'text-amber-600 hover:bg-amber-50' : 'text-green-600 hover:bg-green-50'}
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
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Amenity' : 'Add New Amenity'}</DialogTitle>
            <DialogDescription>
              Fees are entered in yuan but stored as integer fen (1 yuan = 100 fen).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Clubhouse" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" rows={2} maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Location *</Label>
              <Input id="location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Ground Floor" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="capacity">Capacity *</Label>
                <Input id="capacity" type="number" min={1} step={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="slot">Slot Duration *</Label>
                <Select value={form.slot_duration_minutes} onValueChange={(v) => setForm({ ...form, slot_duration_minutes: v as '30' | '60' | '120' })}>
                  <SelectTrigger id="slot"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="60">60 minutes</SelectItem>
                    <SelectItem value="120">120 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="open">Open Time *</Label>
                <Input id="open" type="time" value={form.open_time} onChange={(e) => setForm({ ...form, open_time: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="close">Close Time *</Label>
                <Input id="close" type="time" value={form.close_time} onChange={(e) => setForm({ ...form, close_time: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="deposit">Deposit (¥)</Label>
                <Input id="deposit" type="number" min={0} step="0.01" value={form.deposit_amount} onChange={(e) => setForm({ ...form, deposit_amount: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="usage">Usage Fee (¥)</Label>
                <Input id="usage" type="number" min={0} step="0.01" value={form.usage_fee} onChange={(e) => setForm({ ...form, usage_fee: e.target.value })} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="is_active"
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300"
              />
              <Label htmlFor="is_active" className="cursor-pointer">Active (open for booking)</Label>
            </div>
            <div className="space-y-2">
              <Label htmlFor="blackout_dates">Blackout Dates</Label>
              <Textarea
                id="blackout_dates"
                rows={3}
                placeholder={'One date per line, e.g.\n2026-08-15\n2026-12-25'}
                value={form.blackout_dates}
                onChange={(e) => setForm({ ...form, blackout_dates: e.target.value })}
              />
              <p className="text-xs text-gray-500">
                Dates when the amenity cannot be booked (YYYY-MM-DD, one per line). Existing bookings are not auto-cancelled.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || loading}>
              {(saving || loading) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingId ? 'Save Changes' : 'Create Amenity'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
