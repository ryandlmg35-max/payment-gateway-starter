import { Badge } from "@/components/ui/badge";
import type { ReactElement } from "react";
import { STATUS_LABEL } from "@/lib/use-transactions";
import type { TransactionStatus } from "@/lib/use-transactions";

const STYLE: Record<TransactionStatus, string> = {
  paid: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  pending: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  failed: "border-red-500/30 bg-red-500/10 text-red-300",
  refunded: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  canceled: "border-border bg-secondary text-muted-foreground",
};

export function StatusBadge({ status }: { status: TransactionStatus }): ReactElement {
  return (
    <Badge variant="outline" className={STYLE[status]}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
