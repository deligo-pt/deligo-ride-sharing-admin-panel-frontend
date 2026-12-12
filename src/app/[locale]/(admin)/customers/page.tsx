import { useTranslations } from "next-intl";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { CustomersLiveList } from "@/features/people/customers-live-list";
import { LiveOnly } from "@/features/people/live-only";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("customers");

/** Every customer from the API (admin_plan.md R12). */
export default function CustomersPage() {
  const t = useTranslations("nav.items");
  return isApiAuth() ? <CustomersLiveList /> : <LiveOnly title={t("customers")} />;
}
