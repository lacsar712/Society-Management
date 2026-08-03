'use client';

import { useState, useEffect } from 'react';
import { useAmenities, CreateAmenityData, UpdateAmenityData } from '@/hooks/useAmenities';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Amenity } from '@/types';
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
import { formatPaiseToRupees, rupeesToPaise, PAISE_PER_RUPEE } from '@/lib/constants';
import { Plus, RefreshCw, Loader2, Pencil, Building2, X, Ban } from 'lucide-react';

const emptyForm: CreateAmenityData = {
  name: '',
  description: '',
  location: '',
  capacity: 1,
  slot_duration_minutes: 60,
  open_time: '08:00',
  close_time: '22:00',
  deposit_amount: 0,
  usage_fee: 0,
  is_active: true,
  blackout_dates: [],
};

export default function AdminAmenitiesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { getAmenities, createAmenity, updateAmenity } = useAmenities();

  const isManager = user?.role === 'manager';

  const [amenities, setAmenities] = useState<Amenity[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Amenity | null>(null);
  const [saving, setSaving] = useState(false);

  // Form values — monetary fields are stored in RUPPEES for input convenience.
  // On submit they are converted to PAISE before hitting the API.
  const [form, setForm] = useState<CreateAmenityData & { depositRupees: string; usageRupees: string }>({
    ...emptyForm,
    depositRupees: '0',
    usageRupees: '0',
  });
  const [newBlackoutDate, setNewBlackoutDate] = useState<string>('');

  const fetchAmenities = async () => {
    setLoading(true);
    try {
      // Staff can see inactive amenities too
      const res = await getAmenities(true);
      setAmenities(res.data);
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAmenities(); /* eslint-disable-next-line */ }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, depositRupees: '0', usageRupees: '0', blackout_dates: [] });
    setNewBlackoutDate('');
    setDialogOpen(true);
  };

  const openEdit = (a: Amenity) => {
    setEditing(a);
    setForm({
      name: a.name,
      description: a.description || '',
      location: a.location,
      capacity: a.capacity,
      slot_duration_minutes: a.slot_duration_minutes,
      open_time: a.open_time,
      close_time: a.close_time,
      deposit_amount: a.deposit_amount,
      usage_fee: a.usage_fee,
      is_active: a.is_active,
      blackout_dates: Array.isArray(a.blackout_dates) ? [...a.blackout_dates] : [],
      depositRupees: (a.deposit_amount / PAISE_PER_RUPEE).toFixed(2),
      usageRupees: (a.usage_fee / PAISE_PER_RUPEE).toFixed(2),
    });
    setNewBlackoutDate('');
    setDialogOpen(true);
  };

  const addBlackoutDate = () => {
    if (!newBlackoutDate) return;
    if (form.blackout_dates?.includes(newBlackoutDate)) {
      setNewBlackoutDate('');
      return;
    }
    setForm((f) => ({ ...f, blackout_dates: [...(f.blackout_dates || []), newBlackoutDate].sort() }));
    setNewBlackoutDate('');
  };

  const removeBlackoutDate = (d: string) => {
    setForm((f) => ({ ...f, blackout_dates: (f.blackout_dates || []).filter((x) => x !== d) }));
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.location.trim()) {
      toast({ title: 'Missing fields', description: 'Name and location are required.', variant: 'destructive' });
      return;
    }
    if (form.close_time <= form.open_time) {
      toast({ title: 'Invalid hours', description: 'Close time must be later than open time.', variant: 'destructive' });
      return;
    }
    if (form.capacity < 1) {
      toast({ title: 'Invalid capacity', description: 'Capacity must be at least 1.', variant: 'destructive' });
      return;
    }

    const depositPaise = rupeesToPaise(form.depositRupees);
    const usagePaise = rupeesToPaise(form.usageRupees);

    setSaving(true);
    try {
      if (editing) {
        const payload: UpdateAmenityData = {
          name: form.name.trim(),
          description: form.description,
          location: form.location.trim(),
          capacity: Number(form.capacity),
          slot_duration_minutes: form.slot_duration_minutes,
          open_time: form.open_time,
          close_time: form.close_time,
          deposit_amount: depositPaise,
          usage_fee: usagePaise,
          is_active: form.is_active,
          blackout_dates: form.blackout_dates || [],
        };
        await updateAmenity(editing._id, payload);
        toast({ title: 'Amenity updated', description: 'Changes saved.' });
      } else {
        const payload: CreateAmenityData = {
          name: form.name.trim(),
          description: form.description,
          location: form.location.trim(),
          capacity: Number(form.capacity),
          slot_duration_minutes: form.slot_duration_minutes,
          open_time: form.open_time,
          close_time: form.close_time,
          deposit_amount: depositPaise,
          usage_fee: usagePaise,
          is_active: form.is_active,
          blackout_dates: form.blackout_dates || [],
        };
        await createAmenity(payload);
        toast({ title: 'Amenity created', description: 'New amenity added.' });
      }
      setDialogOpen(false);
      fetchAmenities();
    } catch (e: any) {
      toast({ title: 'Save failed', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Amenity Management</h1>
          <p className="text-gray-600 mt-1">Configure bookable society facilities and their pricing.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchAmenities} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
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

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : amenities.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No amenities configured</h3>
            <p className="text-gray-600 mt-1">Add your first bookable facility.</p>
            {isManager && (
              <Button className="mt-4" onClick={openCreate}>
                <Plus className="h-4 w-4 mr-2" />
                Add Amenity
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-center">Capacity</TableHead>
                  <TableHead className="text-center">Slot (min)</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Deposit</TableHead>
                  <TableHead>Usage Fee</TableHead>
                  <TableHead>Blocked Days</TableHead>
                  <TableHead>Status</TableHead>
                  {isManager && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {amenities.map((a) => (
                  <TableRow key={a._id}>
                    <TableCell className="font-medium">{a.name}</TableCell>
                    <TableCell>{a.location}</TableCell>
                    <TableCell className="text-center">{a.capacity}</TableCell>
                    <TableCell className="text-center">{a.slot_duration_minutes}</TableCell>
                    <TableCell>{a.open_time} – {a.close_time}</TableCell>
                    <TableCell>{formatPaiseToRupees(a.deposit_amount)}</TableCell>
                    <TableCell>{formatPaiseToRupees(a.usage_fee)}</TableCell>
                    <TableCell>
                      {a.blackout_dates && a.blackout_dates.length > 0 ? (
                        <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">
                          <Ban className="h-3 w-3 mr-1" />
                          {a.blackout_dates.length}
                        </Badge>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {a.is_active ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
                      ) : (
                        <Badge variant="outline" className="text-gray-500">Inactive</Badge>
                      )}
                    </TableCell>
                    {isManager && (
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openEdit(a)}>
                          <Pencil className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o && !saving) setDialogOpen(false); }}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Amenity' : 'Add Amenity'}</DialogTitle>
            <DialogDescription>
              Monetary values are entered in Rupees but stored/sent as integer paise.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Clubhouse"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="location">Location *</Label>
              <Input
                id="location"
                placeholder="e.g., Ground floor, near lobby"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                rows={2}
                maxLength={500}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="capacity">Capacity *</Label>
              <Input
                id="capacity"
                type="number"
                min={1}
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: parseInt(e.target.value || '1', 10) })}
              />
            </div>
            <div>
              <Label htmlFor="slot">Slot Duration *</Label>
              <Select
                value={String(form.slot_duration_minutes)}
                onValueChange={(v) => setForm({ ...form, slot_duration_minutes: Number(v) as 30 | 60 | 120 })}
              >
                <SelectTrigger id="slot"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                  <SelectItem value="120">120 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="open">Open Time *</Label>
              <Input
                id="open"
                type="time"
                value={form.open_time}
                onChange={(e) => setForm({ ...form, open_time: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="close">Close Time *</Label>
              <Input
                id="close"
                type="time"
                value={form.close_time}
                onChange={(e) => setForm({ ...form, close_time: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="deposit">Deposit (₹)</Label>
              <Input
                id="deposit"
                type="number"
                min={0}
                step="0.01"
                value={form.depositRupees}
                onChange={(e) => setForm({ ...form, depositRupees: e.target.value })}
              />
              <p className="text-xs text-gray-500 mt-1">= {rupeesToPaise(form.depositRupees)} paise</p>
            </div>
            <div>
              <Label htmlFor="usage">Usage Fee (₹)</Label>
              <Input
                id="usage"
                type="number"
                min={0}
                step="0.01"
                value={form.usageRupees}
                onChange={(e) => setForm({ ...form, usageRupees: e.target.value })}
              />
              <p className="text-xs text-gray-500 mt-1">= {rupeesToPaise(form.usageRupees)} paise</p>
            </div>
            <div className="sm:col-span-2">
              <Label>Status</Label>
              <Select
                value={form.is_active ? 'active' : 'inactive'}
                onValueChange={(v) => setForm({ ...form, is_active: v === 'active' })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active (bookable)</SelectItem>
                  <SelectItem value="inactive">Inactive (hidden from residents)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label>Blackout / unavailable dates</Label>
              <p className="text-xs text-gray-500 mb-2">
                Dates listed here cannot be booked. Existing pending/approved bookings are kept but flagged.
              </p>
              <div className="flex gap-2 mb-2">
                <Input
                  type="date"
                  value={newBlackoutDate}
                  onChange={(e) => setNewBlackoutDate(e.target.value)}
                />
                <Button type="button" variant="outline" onClick={addBlackoutDate} disabled={!newBlackoutDate}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add
                </Button>
              </div>
              {form.blackout_dates && form.blackout_dates.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {form.blackout_dates.map((d) => (
                    <Badge key={d} variant="outline" className="gap-1 pl-2 pr-1 py-1">
                      <Ban className="h-3 w-3 text-amber-600" />
                      <span>{d}</span>
                      <button
                        type="button"
                        onClick={() => removeBlackoutDate(d)}
                        className="ml-1 text-slate-400 hover:text-red-600"
                        aria-label={`Remove ${d}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">No blackout dates.</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editing ? 'Save Changes' : 'Create Amenity'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
