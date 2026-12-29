import { Bridge } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

/** Centered single-card layout shared by all auth flows. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Bridge className="h-4.5 w-4.5 text-white" aria-hidden />
            </div>
            <span className="text-[16px] font-semibold tracking-[-0.005em] text-slate-900">
              {APP_NAME}
            </span>
          </div>
          <p className="text-[13px] text-secondary">
            Team collaboration with accountability built in
          </p>
        </div>
        {children}
        <p className="mt-6 text-center text-[13px] text-slate-400">
          &copy; {new Date().getFullYear()} {APP_NAME}
        </p>
      </div>
    </div>
  );
}
