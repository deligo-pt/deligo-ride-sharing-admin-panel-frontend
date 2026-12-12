import { PlugZap } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/feedback/states";

/** People pages in the demo sign-in: they have only live data now (admin_plan.md R15). */
export function LiveOnly({ title }: { title: string }) {
  const t = useTranslations("people.liveOnly");
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-page-title">{title}</h1>
      <EmptyState icon={PlugZap} title={t("title")} description={t("body")} />
    </div>
  );
}
