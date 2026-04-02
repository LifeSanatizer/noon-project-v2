import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type PageHeaderProps = {
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
  meta?: ReactNode;
};

export function PageHeader({ title, description, backHref, backLabel = "Back", meta }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">Noon onsite tracker</p>
        <h1>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      <div className="page-header-side">
        {meta}
        {backHref ? (
          <Link className="secondary-link" href={backHref}>
            <ArrowLeft size={16} />
            {backLabel}
          </Link>
        ) : null}
      </div>
    </header>
  );
}
