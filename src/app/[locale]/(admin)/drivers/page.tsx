import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { DriversLiveList } from "@/features/people/drivers-live-list";
import { LiveOnly } from "@/features/people/live-only";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("drivers");

/** Every driver from the API (admin_plan.md R10); requests are on Driver requests (R9). */
export default function DriversPage() {
  const t = useTranslations("nav.items");
  return isApiAuth() ? <DriversLiveList /> : <LiveOnly title={t("drivers")} />;
}
