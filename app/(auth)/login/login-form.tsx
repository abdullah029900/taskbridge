"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { loginAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { loginSchema } from "@/server/validators";
import { zodFieldErrors } from "@/components/layout/form-utils";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});

    const formData = new FormData(event.currentTarget);
    formData.set("email", parsed.data.email);
    formData.set("password", parsed.data.password);

    startTransition(async () => {
      const res = await loginAction(formData);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.push(res.data.redirect);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {/* Carries the ?next= destination through the form submission. */}
      <input type="hidden" name="next" value={next} />
      <Field label="Email" htmlFor="email" error={errors.email}>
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
      <Field label="Password" htmlFor="password" error={errors.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </Field>
      <div className="flex items-center justify-end">
        <Link
          href="/forgot-password"
          className="text-[13px] font-medium text-primary hover:underline"
        >
          Forgot your password?
        </Link>
      </div>
      <Button type="submit" className="w-full justify-center" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-secondary">
        New to TaskBridge?{" "}
        <Link href="/register" className="text-[13px] font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
