import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { ResetPasswordForm } from "@/app/(auth)/reset-password/reset-form";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  if (!token) {
    return (
      <Card>
        <CardHeader
          title={
            <span className="block text-[22px] font-semibold tracking-[-0.015em] text-slate-900">
              Invalid reset link
            </span>
          }
          subtitle="This link is missing its token. Request a fresh reset link to continue."
        />
        <CardBody>
          <Link
            href="/forgot-password"
            className={buttonStyles("primary", "md", "w-full justify-center")}
          >
            Request a reset link
          </Link>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="block text-[22px] font-semibold tracking-[-0.015em] text-slate-900">
            Set a new password
          </span>
        }
        subtitle="Choose a new password for your account. All active sessions will be signed out."
      />
      <CardBody>
        <ResetPasswordForm token={token} />
      </CardBody>
    </Card>
  );
}
