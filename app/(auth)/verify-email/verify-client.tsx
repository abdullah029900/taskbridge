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
      <div className="flex flex-col items-center gap-3 py-6 text-sm text-slate-500">
        <LoaderCircle className="h-6 w-6 animate-spin text-brand-600" aria-hidden />
        <p>
          {state === "done"
            ? "Email verified. Taking you to your dashboard…"
            : "Verifying your email address…"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>{message || "We could not verify this email address."}</p>
      </div>
      <div className="flex flex-col gap-2">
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
