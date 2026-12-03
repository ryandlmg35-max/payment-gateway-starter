import type { ReactElement, ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}): ReactElement {
  return (
    <div className="glass glass-lit flex flex-col items-center rounded-3xl px-6 py-14 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground neon-glow">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action === undefined ? null : <div className="mt-6">{action}</div>}
    </div>
  );
}
