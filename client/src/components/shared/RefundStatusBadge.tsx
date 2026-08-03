import { Badge } from '@/components/ui/badge';
import type { RefundStatus } from '@/types';

interface RefundStatusBadgeProps {
  status?: RefundStatus | null;
}

export function RefundStatusBadge({ status }: RefundStatusBadgeProps) {
  if (!status || status === 'not_applicable') return null;

  const map: Record<Exclude<RefundStatus, 'not_applicable'>, { label: string; className: string }> = {
    pending_refund: {
      label: 'Refund pending',
      className: 'bg-amber-100 text-amber-800 hover:bg-amber-100',
    },
    refunded: {
      label: 'Refunded',
      className: 'bg-green-100 text-green-800 hover:bg-green-100',
    },
    forfeited: {
      label: 'Forfeited',
      className: 'bg-red-100 text-red-800 hover:bg-red-100',
    },
  };

  const c = map[status];
  return <Badge className={c.className}>{c.label}</Badge>;
}
