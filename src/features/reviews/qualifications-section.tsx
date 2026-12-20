"use client";

import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { DetailSection } from "@/components/detail/food-detail";
import { InlineAlert } from "@/components/feedback/inline-alert";
import {
  QUALIFICATION_TYPES,
  listDriverDocuments,
  qualificationStateOf,
} from "@/services/registration-review";
import { useDocumentDecisions } from "./registration-decisions";
import { DocumentType, driverDocumentsKey } from "./registration-documents";

/**
 * The Group 2 and CMTVDE certificates (module 4 plan MA2): every version with
 * its dates, and Approve / Reject. They decide ride eligibility only, never
 * KYC or the registration, so they sit apart from the five documents. Used on
 * the registration review and on the driver page: a driver may send them
 * after the registration is finished.
 */
export function QualificationsSection({
  driverProfileId,
  registrationId,
}: {
  driverProfileId: string;
  registrationId?: string;
}) {
  const t = useTranslations("review.qualifications");
  const tDocs = useTranslations("review.registration.documents");
  const versions = useQuery({
    queryKey: driverDocumentsKey(driverProfileId),
    queryFn: () => listDriverDocuments(driverProfileId, { limit: 100 }),
    enabled: !!driverProfileId,
  });
  const { actions, dialogs } = useDocumentDecisions({ driverProfileId, registrationId });

  return (
    <DetailSection title={t("title")} icon={BadgeCheck}>
      <div className="flex flex-col gap-4">
        <p className="flex items-start gap-2 text-sm text-gray-500">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          {t("hint")}
        </p>
        {versions.isError ? (
          <InlineAlert tone="danger">{tDocs("loadFailed")}</InlineAlert>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {QUALIFICATION_TYPES.map((type) => {
              const records = (versions.data?.items ?? [])
                .filter((r) => r.type === type)
                .sort((x, y) => y.version - x.version);
              return (
                <DocumentType
                  key={type}
                  type={type}
                  state={qualificationStateOf(records)}
                  records={records}
                  loading={versions.isPending && versions.fetchStatus !== "idle"}
                  actions={actions}
                />
              );
            })}
          </div>
        )}
      </div>
      {dialogs}
    </DetailSection>
  );
}
