import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Instagram, Menu, MessageCircle, X } from "lucide-react";

import logoAsset from "@/assets/logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { REFERRAL_CODE_PATTERN, REFERRAL_STORAGE_KEY, REFERRAL_TTL_MS } from "@/lib/business-rules";
import { validateReferralCode } from "@/lib/public.functions";

const navigation = [
  { to: "/", label: "Home" },
  { to: "/portfolio", label: "Work" },
  { to: "/affiliates", label: "Partners" },
  { to: "/contact", label: "Contact" },
] as const;

type StoredReferral = { code: string; capturedAt: number };

function ReferralCapture() {
  const href = useRouterState({ select: (state) => state.location.href });
  const validate = useServerFn(validateReferralCode);

  useEffect(() => {
    const url = new URL(href, window.location.origin);
    const code = url.searchParams.get("ref");
    if (!code || !REFERRAL_CODE_PATTERN.test(code)) return;

    void validate({ data: { code: code.toUpperCase() } }).then(({ valid }) => {
      if (!valid) return;
      const referral: StoredReferral = { code: code.toUpperCase(), capturedAt: Date.now() };
      try {
        window.localStorage.setItem(REFERRAL_STORAGE_KEY, JSON.stringify(referral));
      } catch {
        // Referral tracking is optional when browser storage is unavailable.
      }
    });
  }, [href, validate]);

  return null;
}

export function AgencyShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, role, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  const accountPath = role === "admin" ? "/admin" : role === "partner" ? "/partner" : "/auth";
  const accountLabel = role === "admin" ? "Admin" : role === "partner" ? "My dashboard" : "Sign in";

  return (
    <div className="agency-shell">
      <ReferralCapture />
      <header className="agency-header">
        <div className="agency-container agency-header-inner">
          <Link to="/" className="agency-brand" aria-label="Altairagency24 home">
            <img src={logoAsset.url} alt="" className="agency-brand-mark" />
            <span>ALTAIRAGENCY24</span>
          </Link>

          <Button
            className="agency-menu-button"
            variant="outline"
            size="icon"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            title={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X /> : <Menu />}
          </Button>

          <nav className={`agency-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
            {navigation.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                data-active={pathname === item.to}
                aria-current={pathname === item.to ? "page" : undefined}
                className="agency-nav-link"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to={accountPath}
              data-active={pathname === accountPath}
              aria-current={pathname === accountPath ? "page" : undefined}
              className="agency-nav-link"
            >
              {accountLabel}
            </Link>
            {user ? (
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                Sign out
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link to="/contact">
                  Get a quote <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main id="main">{children}</main>

      <footer className="agency-footer">
        <div className="agency-container agency-footer-grid">
          <div className="agency-footer-brand">
            <img src={logoAsset.url} alt="ALTAIRAGENCY24 globe mark" />
            <p>Websites for businesses ready to be found and trusted online.</p>
          </div>
          <div>
            <h2 className="agency-footer-title">Explore</h2>
            <ul className="agency-footer-links">
              <li><Link to="/portfolio">Selected work</Link></li>
              <li><Link to="/affiliates">Partner program</Link></li>
              <li><Link to="/contact">Get a quote</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="agency-footer-title">Talk to us</h2>
            <ul className="agency-footer-links">
              <li><a href="tel:+27736627793">+27 73 662 7793</a></li>
              <li><a href="mailto:Altairwebs24@gmail.com">Altairwebs24@gmail.com</a></li>
              <li>
                <a href="https://wa.me/27736627793" target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden="true" /> WhatsApp
                </a>
              </li>
              <li>
                <a href="https://instagram.com/altairagency_24" target="_blank" rel="noopener noreferrer">
                  <Instagram aria-hidden="true" /> @altairagency_24
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="agency-container agency-footer-bottom">
          <span>© {new Date().getFullYear()} ALTAIRAGENCY24</span>
          <a href="https://www.tiktok.com/@altairagency" target="_blank" rel="noopener noreferrer">
            TikTok <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}