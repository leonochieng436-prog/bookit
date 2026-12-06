import Link from "next/link";
import { CalendarDays } from "lucide-react";

type BookitLogoProps = {
  href?: string;
  label?: string;
  light?: boolean;
  className?: string;
};

export default function BookitLogo({
  href = "/",
  label = "Bookit home",
  light = false,
  className = "",
}: BookitLogoProps) {
  const classes = ["brand-mark", light && "brand-mark-light", className]
    .filter(Boolean)
    .join(" ");

  return (
    <Link href={href} aria-label={label} className={classes}>
      <span className="brand-icon" aria-hidden="true">
        <CalendarDays size={18} strokeWidth={2.5} />
      </span>
      <span>bookit</span>
      <span className="brand-period">.</span>
    </Link>
  );
}
