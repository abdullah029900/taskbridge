"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MailCheck } from "lucide-react";
import {
  changePasswordAction,
  resendVerificationAction,
  updateProfileAction,
} from "@/app/(app)/settings/actions";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { DevLinkBox } from "@/components/layout/dev-link-box";
import { PASSWORD_HINT, zodFieldErrors } from "@/components/layout/form-utils";
import { AVATAR_COLORS } from "@/lib/constants";
import { profileSchema, registerSchema } from "@/server/validators";
import { cn } from "@/lib/utils";

/** Profile card form: display name + avatar color swatches. */
export function ProfileForm({
  initialName,
  initialColor,
  email,
}: {
  initialName: string;
  initialColor: string;
  email?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(initialName);
  const [avatarColor, setAvatarColor] = useState(initialColor);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = profileSchema.safeParse({ name, avatarColor });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await updateProfileAction(parsed.data);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Profile updated.");
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="flex items-center gap-3">
        <Avatar name={name || "?"} color={avatarColor} size="lg" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{name || "Your name"}</p>
          <p className="truncate text-[13px] text-secondary">
            {email || "This is how teammates will see you."}
          </p>
        </div>
      </div>

      <Field label="Full name" htmlFor="profile-name" error={errors.name}>
        <Input
          id="profile-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
        />
      </Field>

      <Field label="Avatar color" error={errors.avatarColor}>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar color">
          {AVATAR_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={avatarColor === color}
              aria-label={`Use color ${color}`}
              onClick={() => setAvatarColor(color)}
              className={cn(
                "h-8 w-8 rounded-full transition-all duration-150",
                avatarColor === color
                  ? "ring-2 ring-primary ring-offset-2"
                  : "hover:scale-110"
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </Field>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

/** Verification status + resend button with the dev-mode link. */
export function VerificationCard({ email }: { email: string }) {
  const [pending, startTransition] = useTransition();
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);

  function resend() {
    startTransition(async () => {
      const res = await resendVerificationAction();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Verification link generated.");
      setVerifyUrl(res.data.verifyUrl);
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-secondary">
        Verification confirms that you control <span className="font-medium text-slate-700">{email}</span>.
        Invitations and password resets depend on a verified address.
      </p>
      {verifyUrl && <DevLinkBox url={verifyUrl} label="Your email verification link" />}
      <div>
        <Button variant="secondary" onClick={resend} disabled={pending}>
          <MailCheck className="h-4 w-4" aria-hidden />
          {pending ? "Generating link…" : "Resend verification link"}
        </Button>
      </div>
    </div>
  );
}

/** Change password: verify current, set new, keep this session only. */
export function PasswordForm() {
  const [pending, startTransition] = useTransition();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = registerSchema.shape.password.safeParse(newPassword);
    if (!parsed.success) {
      setErrors({ newPassword: parsed.error.issues[0]?.message ?? "Invalid password" });
      return;
    }
    if (!currentPassword) {
      setErrors({ currentPassword: "Enter your current password" });
      return;
    }
    if (newPassword !== confirm) {
      setErrors({ confirm: "Passwords do not match" });
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await changePasswordAction({ currentPassword, newPassword });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Password updated. Other sessions were signed out.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field
        label="Current password"
        htmlFor="current-password"
        error={errors.currentPassword}
      >
        <Input
          id="current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
      </Field>
      <Field
        label="New password"
        htmlFor="new-password"
        error={errors.newPassword}
        hint={PASSWORD_HINT}
      >
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </Field>
      <Field
        label="Confirm new password"
        htmlFor="confirm-new-password"
        error={errors.confirm}
      >
        <Input
          id="confirm-new-password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </Field>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-400">
          Changing your password signs out all other sessions.
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? "Updating…" : "Update password"}
        </Button>
      </div>
    </form>
  );
}
