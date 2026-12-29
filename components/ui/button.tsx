import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
export type ButtonSize = "sm" | "md" | "icon";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-brand-700 shadow-sm",
  secondary:
    "bg-surface text-slate-700 border border-border-subtle hover:bg-canvas shadow-sm",
  ghost: "text-secondary hover:bg-surface-container hover:text-slate-900",
  danger: "bg-error text-white hover:bg-red-700 shadow-sm",
  subtle: "bg-primary-container text-on-primary-container hover:bg-brand-100",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  icon: "h-9 w-9 justify-center",
};

export function buttonStyles(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string
) {
  return cn(
    "inline-flex items-center rounded-lg font-medium transition-colors",
    "disabled:opacity-50 disabled:pointer-events-none select-none",
    variantClasses[variant],
    sizeClasses[size],
    className
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonStyles(variant, size, className)} {...props} />;
}
