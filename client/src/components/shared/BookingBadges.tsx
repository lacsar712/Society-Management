import { Badge } from '@/components/ui/badge';
import type { BookingStatus, RefundStatus } from '@/hooks/useAmenities';

// Shared badge renderers so booking status / refund status styling stays
// consistent across resident, admin and schedule views.

export function getBookingStatusBadge(status: BookingStatus | string) {
  switch (status) {
    case 'pending':
      return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Pending</Badge>;
    case 'approved':
      return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>;
    case 'rejected':
      return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Rejected</Badge>;
    case 'cancelled':
      return <Badge className="bg-gray-100 text-gray-700 hover:bg-gray-100">Cancelled</Badge>;
    case 'completed':
      return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Completed</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export function getRefundBadge(refundStatus: RefundStatus | string) {
  switch (refundStatus) {
    case 'pending_refund':
      return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Pending Refund</Badge>;
    case 'refunded':
      return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Refunded</Badge>;
    case 'forfeited':
      return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Forfeited</Badge>;
    case 'not_applicable':
      return <Badge variant="outline">N/A</Badge>;
    default:
      return <Badge variant="outline">{refundStatus}</Badge>;
  }
}
