import Link from "next/link";
import { RecoveryScreen } from "@/components/layout/RecoveryScreen";

export default function NotFound() {
  return (
    <RecoveryScreen
      kicker="404 · Not found"
      title="This page isn't part of HUMANX"
      body="The link may be old or mistyped. Every world starts from the World Hub, or you can go straight to the 3D body."
      action={
        <Link href="/explorer" className="inline-flex h-10 items-center rounded-control bg-accent px-4 text-[13px] font-medium text-[#06141a] hover:brightness-110">
          Open the Body Explorer
        </Link>
      }
    />
  );
}
