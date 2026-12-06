import { Badge } from "@/components/ui/primitives";
import { ORDER_STATUS_LABEL, statusTone } from "@/lib/orderStatus";

export function OrderStatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{ORDER_STATUS_LABEL[status] ?? status}</Badge>;
}
