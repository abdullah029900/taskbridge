import type { Metadata } from "next";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ForgotPasswordForm } from "@/app/(auth)/forgot-password/forgot-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <Card>
      <CardHeader
        title={
          <span className="block text-[22px] font-semibold tracking-[-0.015em] text-slate-900">
            Forgot your password
          </span>
        }
        subtitle="Enter your account email and we will send you a reset link."
      />
      <CardBody>
        <ForgotPasswordForm />
      </CardBody>
    </Card>
  );
}
