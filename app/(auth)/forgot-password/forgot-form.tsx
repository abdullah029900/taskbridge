"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import { forgotPasswordAction } from "@/app/(auth)/actions";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { forgotPasswordSchema } from "@/server/validators";
import { DevLinkBox } from "@/components/layout/dev-link-box";
import { zodFieldErrors } from "@/components/layout/form-utils";

export function ForgotPasswordForm() {
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [resetUrl, setResetUrl] = useState<string | null>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});

    const formData = new FormData();
    formData.set("email", parsed.data.email);

    startTransition(async () => {
      const res = await forgotPasswordAction(formData);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSent(true);
      setResetUrl(res.data?.resetUrl ?? null);
    });
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            If that email exists, a reset link has been sent. The link expires in one hour.
          </p>
        </div>
        {resetUrl && <DevLinkBox url={resetUrl} label="Your password reset link" />}
        <Link
          href="/login"
          className={buttonStyles("secondary", "md", "w-full justify-center")}
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field
        label="Email"
        htmlFor="email"
        error={errors.email}
        hint="We will send a password reset link to this address."
      >
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </Field>
      <Button type="submit" className="w-full justify-center" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <p className="text-center text-sm text-slate-500">
        Remembered it after all?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:text-brand-700">
          Sign in
        </Link>
      </p>
    </form>
  );
}
