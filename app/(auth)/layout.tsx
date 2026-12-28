import { Bridge } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

/** Centered single-card layout shared by all auth flows. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-600 shadow-sm">
            <Bridge className="h-6 w-6 text-white" aria-hidden />
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold tracking-tight text-slate-900">{APP_NAME}</p>
            <p className="text-xs text-slate-500">Team collaboration with accountability built in</p>
          </div>
        </div>
        {children}
        <p className="mt-6 text-center text-xs text-slate-400">
          &copy; {new Date().getFullYear()} {APP_NAME}
        </p>
      </div>
    </div>
  );
}
