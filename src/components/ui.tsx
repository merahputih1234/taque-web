"use client";

/*
 * Komponen tampilan bersama TaQue.
 * Semua halaman aplikasi memakai kerangka, header, kartu, dan tombol yang sama
 * agar lebar, jarak, dan hierarki teks konsisten di setiap layar.
 */

import { useEffect, useId, useState, type ComponentType, type ReactNode } from "react";
import { X } from "lucide-react";

type IconType = ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/* ---------- Kerangka halaman ---------- */

export function Page({
  children,
  width = "wide",
  className,
}: {
  children: ReactNode;
  width?: "wide" | "narrow";
  className?: string;
}) {
  return (
    <main
      data-ui
      className={cx(
        "mx-auto w-full px-4 pb-28 pt-5 sm:px-6 md:pb-12 md:pt-8 lg:px-8",
        width === "wide" ? "max-w-6xl" : "max-w-3xl",
        className,
      )}
    >
      {children}
    </main>
  );
}

const clockFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function LiveClock({ className }: { className?: string }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setNow(clockFormatter.format(new Date()).replace(" pukul ", " · "));
    update();
    const interval = window.setInterval(update, 30_000);
    return () => window.clearInterval(interval);
  }, []);
  return (
    <time aria-label="Waktu WIB" className={cx("tabular-nums", className)}>
      {now ? `${now} WIB` : "\u00a0"}
    </time>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="mb-6 md:mb-8">
      <div className="mb-3 flex min-h-5 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
        <div className="min-w-0">{back}</div>
        <LiveClock />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-2xl">
          {eyebrow && <p className="ui-eyebrow">{eyebrow}</p>}
          <h1 className="mt-1 text-2xl font-black leading-tight text-slate-900 dark:text-white sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/* ---------- Kartu & bagian ---------- */

export function Card({
  children,
  className,
  padded = true,
  as: Tag = "section",
  id,
  tone = "default",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  as?: "section" | "article" | "div" | "aside" | "form";
  id?: string;
  tone?: "default" | "subtle" | "brand" | "danger";
} & Record<string, unknown>) {
  const toneClass = {
    default: "ui-card",
    subtle: "ui-card-subtle",
    brand: "ui-hero",
    danger: "ui-card ui-card-danger",
  }[tone];
  return (
    <Tag id={id} className={cx(toneClass, padded && "p-5 sm:p-6", className)} {...rest}>
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  description,
  icon: Icon,
  action,
  id,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: IconType;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div className={cx("mb-5 flex items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {Icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-white/10 dark:text-blue-200">
            <Icon size={19} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2 id={id} className="text-lg font-black leading-snug text-slate-900 dark:text-white">{title}</h2>
            {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
          </div>
          {description && <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{description}</p>}
        </div>
      </div>
    </div>
  );
}

export function SectionTitle({
  title,
  description,
  action,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="text-lg font-black text-slate-900 dark:text-white">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

/* ---------- Statistik ---------- */

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: IconType;
  tone?: "default" | "income" | "expense" | "accent";
  className?: string;
}) {
  const iconTone = {
    default: "bg-blue-50 text-blue-700 dark:bg-white/10 dark:text-blue-200",
    income: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
    expense: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300",
    accent: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  }[tone];
  return (
    <div className={cx("ui-card flex min-w-0 flex-col gap-3 p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-[11px] font-bold uppercase leading-4 tracking-wider text-slate-500 dark:text-slate-400 sm:text-xs">{label}</p>
        {Icon && (
          <span className={cx("grid size-8 shrink-0 place-items-center rounded-lg", iconTone)}>
            <Icon size={16} />
          </span>
        )}
      </div>
      <p className="break-words text-lg font-black leading-tight tabular-nums text-slate-900 dark:text-white sm:text-2xl">{value}</p>
      {hint && <p className="-mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function Progress({ value, tone = "brand", label }: { value: number; tone?: "brand" | "income" | "warning" | "light"; label?: string }) {
  const percent = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const bar = {
    brand: "bg-blue-600 dark:bg-blue-300",
    income: "bg-teal-500",
    warning: "bg-amber-500",
    light: "bg-white",
  }[tone];
  const track = tone === "light" ? "bg-white/20" : "bg-slate-100 dark:bg-white/10";
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className={cx("h-2 w-full overflow-hidden rounded-full", track)}
    >
      <div className={cx("h-full rounded-full transition-[width] duration-500", bar)} style={{ width: `${percent}%` }} />
    </div>
  );
}

/* ---------- Tombol & input ---------- */

type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger" | "soft";
type ButtonSize = "sm" | "md" | "lg" | "icon";

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) {
  const base = "ui-btn inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap rounded-xl disabled:cursor-not-allowed disabled:opacity-50";
  const sizes: Record<ButtonSize, string> = {
    sm: "h-9 px-3 text-xs",
    md: "h-11 px-4 text-sm",
    lg: "h-12 px-5 text-sm",
    icon: "size-11 shrink-0",
  };
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-blue-800 text-white hover:bg-blue-700 dark:bg-blue-300 dark:text-blue-950 dark:hover:bg-blue-200",
    accent: "bg-amber-500 text-[#2b1600] hover:bg-amber-400",
    secondary: "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10",
    ghost: "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10",
    danger: "bg-red-600 text-white hover:bg-red-700",
    soft: "bg-blue-50 text-blue-800 hover:bg-blue-100 dark:bg-white/10 dark:text-blue-100 dark:hover:bg-white/15",
  };
  return cx(base, sizes[size], variants[variant], extra);
}

export const fieldClass =
  "ui-field mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 dark:bg-white/5 dark:text-white dark:disabled:bg-white/10";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("block text-sm font-semibold text-slate-800 dark:text-slate-100", className)}>
      {label}
      {children}
      {hint && <span className="mt-1.5 block text-xs font-normal leading-5 text-slate-500 dark:text-slate-400">{hint}</span>}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  name,
  defaultChecked,
  label,
  description,
  icon: Icon,
  disabled,
}: {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  name?: string;
  defaultChecked?: boolean;
  label: ReactNode;
  description?: ReactNode;
  icon?: IconType;
  disabled?: boolean;
}) {
  return (
    <label className={cx("flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200 p-4 transition-colors hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5", disabled && "cursor-not-allowed opacity-60")}>
      <span className="flex min-w-0 items-start gap-3">
        {Icon && <Icon size={18} className="mt-0.5 shrink-0 text-blue-700 dark:text-blue-300" />}
        <span className="min-w-0">
          <span className="block text-sm font-bold text-slate-900 dark:text-white">{label}</span>
          {description && <span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</span>}
        </span>
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          type="checkbox"
          name={name}
          className="peer sr-only"
          disabled={disabled}
          {...(checked !== undefined
            ? { checked, onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange?.(event.target.checked) }
            : { defaultChecked })}
        />
        <span className="ui-switch relative h-6 w-11 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-blue-800 peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-500 dark:bg-white/20 dark:peer-checked:bg-blue-300" />
      </span>
    </label>
  );
}

/* ---------- Umpan balik ---------- */

export function Alert({
  tone = "info",
  children,
  className,
  title,
}: {
  tone?: "info" | "success" | "warning" | "error";
  children: ReactNode;
  className?: string;
  title?: ReactNode;
}) {
  const tones = {
    info: "border-blue-100 bg-blue-50 text-blue-900 dark:border-white/10 dark:bg-white/5 dark:text-blue-100",
    success: "border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-100",
    warning: "border-amber-200 bg-[#fff2df] text-[#6b3d00] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100",
    error: "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-xl border px-4 py-3 text-sm leading-6", tones[tone], className)}>
      {title && <p className="font-bold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: IconType;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center dark:border-white/15", className)}>
      {Icon && (
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-white/10 dark:text-blue-200">
          <Icon size={22} />
        </span>
      )}
      <p className="mt-3 font-bold text-slate-900 dark:text-white">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "success" | "warning" | "danger" | "muted" }) {
  const tones = {
    default: "bg-blue-50 text-blue-800 dark:bg-white/10 dark:text-blue-100",
    success: "bg-teal-50 text-teal-800 dark:bg-teal-500/15 dark:text-teal-200",
    warning: "bg-[#fff2df] text-[#6b3d00] dark:bg-amber-500/15 dark:text-amber-200",
    danger: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-200",
    muted: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300",
  };
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold", tones[tone])}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/10", className)} />;
}

/* ---------- Tab / pilihan segmen ---------- */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: ReactNode; count?: number }>;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cx("flex min-w-0 gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-white/5", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cx(
              "ui-btn flex min-w-fit flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold transition-colors",
              active
                ? "bg-white text-blue-900 shadow-sm dark:bg-white/15 dark:text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white",
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={cx("rounded-full px-1.5 text-[11px]", active ? "bg-blue-50 text-blue-800 dark:bg-white/15 dark:text-white" : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300")}>
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Modal ---------- */

export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  size = "md",
}: {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg";
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#140b30]/55 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
        className={cx(
          "ui-modal flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#1d1242] sm:rounded-3xl",
          size === "md" ? "sm:max-w-lg" : "sm:max-w-2xl",
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-white/10 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-black text-slate-900 dark:text-white">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className={buttonClass("ghost", "icon", "-mr-2 -mt-1 size-9")}>
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] dark:border-white/10 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Daftar ---------- */

export function ListRow({
  icon,
  title,
  subtitle,
  trailing,
  onClick,
  href,
}: {
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  href?: string;
}) {
  const content = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</span>}
      </span>
      {trailing && <span className="shrink-0 text-right">{trailing}</span>}
    </>
  );
  const className = "flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/5 sm:px-5";
  if (href) return <a href={href} className={className}>{content}</a>;
  if (onClick) return <button type="button" onClick={onClick} className={className}>{content}</button>;
  return <div className={className}>{content}</div>;
}
