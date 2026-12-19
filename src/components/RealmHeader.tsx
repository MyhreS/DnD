import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";

/**
 * The one page header with a back link. Every page that navigates "up" uses
 * it, so "‹ Back" / "‹ Campaigns" always sits in the same top-left corner.
 * `children` fill the rest of the bar (e.g. the campaign desk's chapter tabs).
 */
export function RealmHeader({ back, label = "Back", className, children }: {
  back: string;
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  const signedIn = useAuthStore((s) => s.status === "allowed");
  return (
    <header className={className ? `realm-header ${className}` : "realm-header"}>
      <Link className="realm-back" to={back} replace aria-label={label}>‹ {label}</Link>
      {children ?? (!signedIn && <Link className="realm-sign-in" to="/">Sign in</Link>)}
    </header>
  );
}
