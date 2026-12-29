import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/session";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoginForm } from "@/app/(auth)/login/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  // Already signed in → straight to the app.
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  const params = await searchParams;
  const next =
    typeof params.next === "string" &&
    params.next.startsWith("/") &&
    !params.next.startsWith("//") &&
    !params.next.startsWith("/\\")
      ? params.next
      : "/dashboard";

  return (
    <Card>
      <CardHeader
        title={
          <span className="block text-[22px] font-semibold tracking-[-0.015em] text-slate-900">
            Sign in
          </span>
        }
        subtitle="Welcome back. Pick up where your team left off."
      />
      <CardBody>
        <LoginForm next={next} />
      </CardBody>
    </Card>
  );
}
