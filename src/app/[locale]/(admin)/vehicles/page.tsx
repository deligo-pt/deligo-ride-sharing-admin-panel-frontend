import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { LiveOnly } from "@/features/people/live-only";
import { VehiclesLiveList } from "@/features/people/vehicles-live-list";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("vehicles");

/** Every vehicle from the API (admin_plan.md R14). */
export default function VehiclesPage() {
  const t = useTranslations("nav.items");
  return isApiAuth() ? <VehiclesLiveList /> : <LiveOnly title={t("vehicles")} />;
}
