import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: "default" | "warning" | "danger";
  href?: string;
};

export function StatCard({ label, value, icon: Icon, tone = "default", href }: StatCardProps) {
  const content = (
    <>
      <span className="stat-card-label">
        <Icon size={16} />
        {label}
      </span>
      <strong>{value}</strong>
    </>
  );

  if (href) {
    return (
      <a className={`stat-card stat-card-link stat-card-${tone}`} href={href}>
        {content}
      </a>
    );
  }

  return <article className={`stat-card stat-card-${tone}`}>{content}</article>;
}
