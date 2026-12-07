import Link from "next/link";
import { Art, type ArtName } from "./illustrations";

export function Empty({ art = "boxes", title, text, href, action }: { art?: ArtName; title: string; text?: string; href?: string; action?: string }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center">
      <Art name={art} />
      <h2>{title}</h2>
      {text && <p className="max-w-sm text-muted">{text}</p>}
      {href && action && <Link href={href} className="btn btn-primary">{action}</Link>}
    </div>
  );
}
