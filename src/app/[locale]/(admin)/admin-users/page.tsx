import { isApiAuth } from "@/lib/api/config";
import { InviteAdminCard } from "@/features/admins/invite-admin-card";
import { ModulePlaceholder, moduleMetadata } from "@/components/feedback/module-placeholder";

export const generateMetadata = moduleMetadata("admins");

export default function AdminUsersPage() {
  // Real sign-in (api_plan.md A4): inviting works; the list stays a placeholder.
  if (isApiAuth())
    return (
      <div className="flex flex-col gap-6">
        <InviteAdminCard />
        <ModulePlaceholder module="admins" />
      </div>
    );
  return <ModulePlaceholder module="admins" />;
}
