import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  hint?: string;
}

export function EmptyState({ icon: Icon = Inbox, title, hint }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <Icon />
      <div className="title">{title}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}
