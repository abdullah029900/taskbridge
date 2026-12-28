import type { Metadata } from "next";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { VerifyEmailClient } from "@/app/(auth)/verify-email/verify-client";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <Card>
      <CardHeader
        title="Verify your email"
        subtitle="Verifying your email unlocks account notifications and invitations."
      />
      <CardBody>
        {token ? (
          <VerifyEmailClient token={token} />
        ) : (
          <p className="text-sm text-slate-600">
            This verification link is missing its token. Sign in and resend a verification email
            from your account settings.
          </p>
        )}
      </CardBody>
    </Card>
  );
}
