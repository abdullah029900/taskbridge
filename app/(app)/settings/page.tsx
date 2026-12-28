import type { Metadata } from "next";
import { BadgeCheck, Clock } from "lucide-react";
import { requireUser } from "@/server/session";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { fmtDate } from "@/lib/utils";
import {
  PasswordForm,
  ProfileForm,
  VerificationCard,
} from "@/app/(app)/settings/settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Manage your profile, account security and email verification."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Profile" subtitle="Your name and avatar across TaskBridge." />
          <CardBody>
            <ProfileForm initialName={user.name} initialColor={user.avatar_color} />
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Account" subtitle="Your account identity and email status." />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Email address
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">{user.email}</p>
                </div>
                {user.email_verified ? (
                  <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    <BadgeCheck className="h-3 w-3" aria-hidden />
                    Verified
                  </Badge>
                ) : (
                  <Badge className="border-amber-200 bg-amber-50 text-amber-700">
                    Not verified
                  </Badge>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Member since
                </p>
                <p className="inline-flex items-center gap-1.5 text-sm text-slate-600">
                  <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                  {fmtDate(user.created_at)}
                </p>
              </div>

              {!user.email_verified && (
                <div className="border-t border-slate-100 pt-4">
                  <VerificationCard email={user.email} />
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Security"
              subtitle="Change your password. Other sessions will be signed out."
            />
            <CardBody>
              <PasswordForm />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
