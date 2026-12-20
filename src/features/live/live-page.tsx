"use client";

import { MapPinOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/feedback/states";
import { PageBanner } from "@/components/page/page-banner";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isApiAuth } from "@/lib/api/config";
import { LiveView } from "./live-view";

/**
 * Live Driver Tracking. The API has no admin route for drivers' positions
 * (19 Dec 2026), so a real sign-in gets an empty page instead of invented
 * drivers. The sample map stays for the demo sign-in.
 */
export function LivePage() {
  const t = useTranslations("live");
  if (!isApiAuth()) return <LiveView />;
  return (
    <div className="flex flex-col gap-5">
      <PageBanner title={t("title")} subtitle={t("notReady.subtitle")} />
      <div className="rounded-2xl bg-card shadow-md ring-1 ring-black/5">
        <EmptyState
          icon={MapPinOff}
          title={t("notReady.title")}
          description={t("notReady.body")}
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/drivers">{t("notReady.action")}</Link>
            </Button>
          }
        />
      </div>
    </div>
  );
}
