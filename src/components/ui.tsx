import { Brain, Cloud, Cpu, Database, Layers, Server, Shield, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";

const ICONS: Record<string, LucideIcon> = {
  server: Server,
  cloud: Cloud,
  layers: Layers,
  brain: Brain,
  database: Database,
  shield: Shield,
  cpu: Cpu,
  sparkles: Sparkles,
};

export function UniverseIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon className={className} aria-hidden />;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
        <defs>
          <linearGradient id="cf-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#63d2ee" />
            <stop offset="1" stopColor="#a48cff" />
          </linearGradient>
        </defs>
        <path d="M13 2.5 22.1 7.75v10.5L13 23.5 3.9 18.25V7.75z" fill="none" stroke="url(#cf-mark)" strokeWidth="1.5" />
        <circle cx="13" cy="13" r="2.6" fill="url(#cf-mark)" />
        <path d="M13 5.5v4.6M19.5 16.7l-4-2.3M6.5 16.7l4-2.3" stroke="url(#cf-mark)" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      {!compact && <span className="text-[15px] font-semibold tracking-tight text-fg">CurioForge</span>}
    </span>
  );
}

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all duration-200 ease-swift disabled:cursor-not-allowed disabled:opacity-40";
const BUTTON_VARIANTS = {
  primary: "bg-fg text-ink-950 hover:bg-white shadow-[0_0_0_1px_rgb(255_255_255/0.1),0_8px_24px_-8px_rgb(99_210_238/0.5)]",
  accent: "bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] text-[var(--accent)] border border-[color-mix(in_srgb,var(--accent)_40%,transparent)] hover:bg-[color-mix(in_srgb,var(--accent)_24%,transparent)]",
  ghost: "border border-line text-fg-muted hover:border-line-strong hover:text-fg hover:bg-white/[0.03]",
  quiet: "text-fg-muted hover:text-fg hover:bg-white/[0.04]",
};
const BUTTON_SIZES = { sm: "h-8 px-3", md: "h-10 px-4", lg: "h-12 px-6 text-[15px]" };

interface ButtonStyle {
  variant?: keyof typeof BUTTON_VARIANTS;
  size?: keyof typeof BUTTON_SIZES;
  className?: string;
}

function buttonClass({ variant = "ghost", size = "md", className = "" }: ButtonStyle) {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`;
}

export function Button({ variant, size, className, ...props }: ButtonStyle & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={buttonClass({ variant, size, className })} />;
}

export function LinkButton({ variant, size, className, href, children }: ButtonStyle & { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={buttonClass({ variant, size, className })}>
      {children}
    </Link>
  );
}

export function Chip({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "accent" | "green" | "amber" | "rose" }) {
  const tones = {
    neutral: "border-line text-fg-muted",
    accent: "border-[color-mix(in_srgb,var(--accent)_40%,transparent)] text-[var(--accent)]",
    green: "border-green/40 text-green",
    amber: "border-amber/40 text-amber",
    rose: "border-rose/40 text-rose",
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${tones[tone]}`}>{children}</span>;
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
      <div className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-700 ease-swift" style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-white/[0.04] ${className}`} />;
}

export function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-fg">{title}</h2>
      </div>
      {children}
    </div>
  );
}
