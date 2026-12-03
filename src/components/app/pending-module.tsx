import { Hammer } from "lucide-react";
import type { ReactElement } from "react";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";

export function PendingModule({
  title,
  description,
  detail,
}: {
  title: string;
  description: string;
  detail: string;
}): ReactElement {
  return (
    <div>
      <PageHeader title={title} description={description} />
      <EmptyState icon={<Hammer className="size-6" />} title="Módulo em construção" description={detail} />
    </div>
  );
}
