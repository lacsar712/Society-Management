'use client';

import { useState, useEffect } from 'react';
import { useAmenities, Amenity, AmenityPayload } from '@/hooks/useAmenities';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { formatPaise, paiseToRupees, rupeesToPaise } from '@/lib/utils';
import { Plus, Building2 } from 'lucide-react';

// Operator-facing form state uses RUPEES; converted to paise before submit.
interface FormState {
  name: string;
  description: string;
  location: string;
  capacity: string;
  slot_duration_minutes: string;
  open_time: string;
  close_time: string;
  deposit_rupees: string;
  usage_fee_rupees: string;
  is_active: boolean;
  blackout_dates: string; // comma / newline separated YYYY-MM-DD in the form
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
  blackout_dates: '',
};

export default function AdminAmenitiesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { getAmenities, createAmenity, updateAmenity } = useAmenities();

  const isManager = user?.role === 'manager';

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Amenity | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAmenities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAmenities = async () => {
    setDataLoading(true);
    try {
      // Managers/admins can see inactive amenities too
      const res = await getAmenities(true);
      setAmenities(res.data);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setDataLoading(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (a: Amenity) => {
    setEditing(a);
    setForm({
      name: a.name,
      description: a.description || '',
      location: a.location,
      capacity: String(a.capacity),
      slot_duration_minutes: String(a.slot_duration_minutes),
      open_time: a.open_time,
      close_time: a.close_time,
      deposit_rupees: String(paiseToRupees(a.deposit_amount)),
      usage_fee_rupees: String(paiseToRupees(a.usage_fee)),
      is_active: a.is_active,
      blackout_dates: (a.blackout_dates || []).join('\n'),
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    // Convert operator's rupee inputs to integer paise
    const depositPaise = rupeesToPaise(form.deposit_rupees);
    const usagePaise = rupeesToPaise(form.usage_fee_rupees);
    if (depositPaise === null || usagePaise === null) {
      return toast({ title: 'Invalid amount', description: 'Deposit and usage fee must be valid non-negative amounts.', variant: 'destructive' });
    }
    const capacity = parseInt(form.capacity, 10);
    if (isNaN(capacity) || capacity < 1) {
      return toast({ title: 'Invalid capacity', description: 'Capacity must be at least 1.', variant: 'destructive' });
    }
    if (!form.name.trim() || !form.location.trim()) {
      return toast({ title: 'Missing fields', description: 'Name and location are required.', variant: 'destructive' });
    }

    // Parse blackout dates (split on comma / whitespace / newlines) and validate format
    const blackoutDates = form.blackout_dates
      .split(/[\s,]+/)
      .map((d) => d.trim())
      .filter(Boolean);
    const badDate = blackoutDates.find((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d));
    if (badDate) {
      return toast({ title: 'Invalid blackout date', description: `"${badDate}" must be in YYYY-MM-DD format.`, variant: 'destructive' });
    }

    const payload: AmenityPayload = {
      name: form.name.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      capacity,
      slot_duration_minutes: parseInt(form.slot_duration_minutes, 10),
      open_time: form.open_time,
      close_time: form.close_time,
      deposit_amount: depositPaise,
      usage_fee: usagePaise,
      is_active: form.is_active,
      blackout_dates: blackoutDates,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateAmenity(editing._id, payload);
        toast({ title: 'Amenity updated' });
      } else {
        await createAmenity(payload);
        toast({ title: 'Amenity created' });
      }
      setDialogOpen(false);
      fetchAmenities();
    } catch (error: any) {
      toast({ title: 'Save failed', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Amenities</h1>
          <p className="text-gray-600 mt-1">Manage bookable community facilities</p>
        </div>
        {isManager && (
          <Button onClick={openCreate} className="gap-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800">
            <Plus className="w-4 h-4" /> New Amenity
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" /> Facility List
          </CardTitle>
          <CardDescription>
            {isManager ? 'Create and edit amenities, fees, hours and availability.' : 'View amenities (only managers can edit).'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {dataLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse h-12 bg-gray-200 rounded" />
              ))}
            </div>
          ) : amenities.length === 0 ? (
            <div className="text-center py-12 text-gray-500">No amenities yet.</div>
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
                    <TableHead>Deposit</TableHead>
                    <TableHead>Usage Fee</TableHead>
                    <TableHead>Status</TableHead>
                    {isManager && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {amenities.map((a) => (
                    <TableRow key={a._id}>
                      <TableCell className="font-medium">{a.name}</TableCell>
                      <TableCell>{a.location}</TableCell>
                      <TableCell>{a.open_time}–{a.close_time}</TableCell>
                      <TableCell>{a.slot_duration_minutes} min</TableCell>
                      <TableCell>{a.capacity}</TableCell>
                      <TableCell>{formatPaise(a.deposit_amount)}</TableCell>
                      <TableCell>{formatPaise(a.usage_fee)}</TableCell>
                      <TableCell>
                        {a.is_active ? (
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
                        ) : (
                          <Badge className="bg-gray-100 text-gray-700 hover:bg-gray-100">Inactive</Badge>
                        )}
                      </TableCell>
                      {isManager && (
                        <TableCell>
                          <Button variant="outline" size="sm" onClick={() => openEdit(a)}>Edit</Button>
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

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Amenity' : 'New Amenity'}</DialogTitle>
            <DialogDescription>Amounts are entered in rupees (₹) and stored precisely.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Clubhouse" />
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Ground Floor - Community Block" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} maxLength={500} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Capacity</Label>
                <Input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Slot Duration</Label>
                <Select value={form.slot_duration_minutes} onValueChange={(v) => setForm({ ...form, slot_duration_minutes: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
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
                <Label>Open Time</Label>
                <Input type="time" value={form.open_time} onChange={(e) => setForm({ ...form, open_time: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Close Time</Label>
                <Input type="time" value={form.close_time} onChange={(e) => setForm({ ...form, close_time: e.target.value })} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Deposit (₹)</Label>
                <Input type="number" min={0} step="0.01" value={form.deposit_rupees} onChange={(e) => setForm({ ...form, deposit_rupees: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Usage Fee (₹)</Label>
                <Input type="number" min={0} step="0.01" value={form.usage_fee_rupees} onChange={(e) => setForm({ ...form, usage_fee_rupees: e.target.value })} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="blackout">Blackout Dates</Label>
              <Textarea
                id="blackout"
                value={form.blackout_dates}
                onChange={(e) => setForm({ ...form, blackout_dates: e.target.value })}
                rows={3}
                placeholder="One YYYY-MM-DD per line (e.g. 2026-08-15)"
              />
              <p className="text-sm text-gray-500">Dates on which this amenity cannot be booked. Existing bookings are not auto-cancelled.</p>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="is_active"
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4"
              />
              <Label htmlFor="is_active" className="cursor-pointer">Active (available for new bookings)</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Amenity'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
