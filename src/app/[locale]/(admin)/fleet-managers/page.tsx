import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { FleetLiveList } from "@/features/people/fleet-live-list";
import { LiveOnly } from "@/features/people/live-only";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("fleet");

/** Fleet accounts from the API (admin_plan.md R13); approvals are on Fleet manager requests (R9). */
export default function FleetManagersPage() {
  const t = useTranslations("nav.items");
  return isApiAuth() ? <FleetLiveList /> : <LiveOnly title={t("fleet")} />;
}
