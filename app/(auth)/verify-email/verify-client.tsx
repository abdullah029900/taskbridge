"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import { verifyEmailAction } from "@/app/(auth)/actions";
import { buttonStyles } from "@/components/ui/button";

/**
 * Auto-runs the verification once on mount and reports the outcome.
 * The toast survives the client-side navigation to /dashboard.
 */
export function VerifyEmailClient({ token }: { token: string }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const startedRef = useRef(false);
  const [state, setState] = useState<"verifying" | "done" | "error">("verifying");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    startTransition(async () => {
      const res = await verifyEmailAction(token);
      if (res.ok) {
        setState("done");
        toast.success("Email verified. Welcome aboard.");
        router.push("/dashboard");
      } else {
        setState("error");
        setMessage(res.error);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === "verifying" || state === "done") {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-sm text-secondary">
        <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-container">
          <LoaderCircle className="h-5 w-5 animate-spin text-primary" aria-hidden />
        </span>
        <p>
          {state === "done"
            ? "Email verified. Taking you to your dashboard…"
            : "Verifying your email address…"}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-error-container">
        <TriangleAlert className="h-5 w-5 text-error" aria-hidden />
      </span>
      <p className="text-sm text-secondary">
        {message || "We could not verify this email address."}
      </p>
      <div className="mt-1 flex w-full flex-col gap-2">
        <Link href="/dashboard" className={buttonStyles("primary", "md", "w-full justify-center")}>
          Go to dashboard
        </Link>
        <Link
          href="/settings"
          className={buttonStyles("secondary", "md", "w-full justify-center")}
        >
          Resend verification from settings
        </Link>
      </div>
    </div>
  );
}
