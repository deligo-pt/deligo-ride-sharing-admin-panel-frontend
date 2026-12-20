import { useTranslations } from "next-intl";
import { ModulePlaceholder, moduleMetadata } from "@/components/feedback/module-placeholder";
import { PageBanner } from "@/components/page/page-banner";
import { MyAccountCard } from "@/features/settings/my-account-card";

export const generateMetadata = moduleMetadata("settings");

/**
 * Settings: the admin's own account first (plan PA3, live and read-only),
 * then the platform settings, which are still to come.
 */
export default function SettingsPage() {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={t("nav.items.settings")} subtitle={t("settings.account.pageBody")} />
      <MyAccountCard />
      <ModulePlaceholder module="settings" banner={false} />
    </div>
  );
}
