import { Badge } from '@/components/ui/badge';
import { BookingStatus } from '@/types';
import { Clock, CheckCircle2, XCircle, Ban, CalendarCheck } from 'lucide-react';

interface BookingStatusBadgeProps {
  status: BookingStatus;
}

export function BookingStatusBadge({ status }: BookingStatusBadgeProps) {
  const config: Record<BookingStatus, { label: string; className: string; icon: React.ReactNode }> = {
    pending: {
      label: 'Pending',
      className: 'bg-amber-100 text-amber-800 hover:bg-amber-100',
      icon: <Clock className="h-3 w-3 mr-1" />,
    },
    approved: {
      label: 'Approved',
      className: 'bg-green-100 text-green-800 hover:bg-green-100',
      icon: <CheckCircle2 className="h-3 w-3 mr-1" />,
    },
    rejected: {
      label: 'Rejected',
      className: 'bg-red-100 text-red-800 hover:bg-red-100',
      icon: <XCircle className="h-3 w-3 mr-1" />,
    },
    cancelled: {
      label: 'Cancelled',
      className: 'bg-slate-200 text-slate-700 hover:bg-slate-200',
      icon: <Ban className="h-3 w-3 mr-1" />,
    },
    completed: {
      label: 'Completed',
      className: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      icon: <CalendarCheck className="h-3 w-3 mr-1" />,
    },
  };

  const c = config[status];
  return (
    <Badge className={c.className}>
      {c.icon}
      {c.label}
    </Badge>
  );
}
