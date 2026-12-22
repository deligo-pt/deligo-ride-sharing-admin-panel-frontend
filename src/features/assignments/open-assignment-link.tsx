"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isOpenAssignment, listAssignments } from "@/services/assignments";
import { assignmentHref, assignmentsKey } from "./queries";

/**
 * "Open the assignment" for a driver's or a vehicle's open pair (module 7
 * plan AA2). Nothing while there is none, or while it loads.
 */
export function OpenAssignmentLink({
  driverProfileId,
  vehicleId,
}: {
  driverProfileId?: string;
  vehicleId?: string;
}) {
  const t = useTranslations("assignments");
  const filter = { driverProfileId, vehicleId, limit: 10 };
  const query = useQuery({
    queryKey: [...assignmentsKey, "list", filter],
    queryFn: () => listAssignments(filter),
    enabled: !!(driverProfileId || vehicleId),
  });
  const open = query.data?.items.find((a) => isOpenAssignment(a.status));
  if (!open) return null;
  return (
    <Link href={assignmentHref(open.id)} className="text-sm text-primary hover:underline">
      {t("openAssignment")}
    </Link>
  );
}
