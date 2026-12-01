import Link from 'next/link';

/** Breadcrumb trail from the design: links (or plain text with no href), then the current page. */
export function Crumbs({
  trail,
  current,
}: {
  trail: { href?: string; label: string }[];
  current: string;
}) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {trail.map((c) => (
        <span key={`${c.href ?? ''}-${c.label}`} style={{ display: 'contents' }}>
          {c.href ? <Link href={c.href}>{c.label}</Link> : <span>{c.label}</span>}
          <span aria-hidden="true">/</span>
        </span>
      ))}
      <span aria-current="page">{current}</span>
    </nav>
  );
}

/** Big display heading with a line under it and an optional action on the right. */
export function PageHead({
  title,
  sub,
  action,
  id,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="pg-h">
      <div>
        <h1 className="disp" id={id}>
          {title}
        </h1>
        {sub ? <p>{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}
