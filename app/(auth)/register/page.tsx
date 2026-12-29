import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/session";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { RegisterForm } from "@/app/(auth)/register/register-form";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  // Already signed in → straight to the app.
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <Card>
      <CardHeader
        title={
          <span className="block text-[22px] font-semibold tracking-[-0.015em] text-slate-900">
            Create your account
          </span>
        }
        subtitle="Set up your workspace and invite your team in minutes."
      />
      <CardBody>
        <RegisterForm />
      </CardBody>
    </Card>
  );
}
