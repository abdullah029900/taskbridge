"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { resetPasswordAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { registerSchema } from "@/server/validators";
import { PASSWORD_HINT, zodFieldErrors } from "@/components/layout/form-utils";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = registerSchema.shape.password.safeParse(password);
    if (!parsed.success) {
      setErrors({ password: parsed.error.issues[0]?.message ?? "Invalid password" });
      return;
    }
    if (password !== confirm) {
      setErrors({ confirm: "Passwords do not match" });
      return;
    }
    setErrors({});

    const formData = new FormData();
    formData.set("token", token);
    formData.set("password", password);

    startTransition(async () => {
      const res = await resetPasswordAction(formData);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Password updated. Please sign in with your new password.");
      router.push("/login");
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="New password" htmlFor="password" error={errors.password} hint={PASSWORD_HINT}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm}>
        <Input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat the new password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
      </Field>
      <Button type="submit" className="w-full justify-center" disabled={pending}>
        {pending ? "Setting password…" : "Set new password"}
      </Button>
      <p className="text-center text-sm text-secondary">
        Remembered your password?{" "}
        <Link href="/login" className="text-[13px] font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
