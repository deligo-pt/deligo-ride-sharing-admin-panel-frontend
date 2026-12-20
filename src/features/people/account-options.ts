import { ACCOUNT_STATUSES, type AccountStatus } from "@/lib/api/review-types";

/**
 * The Account filter's choices with how many accounts each has (plan PA2),
 * counted from the whole loaded list, not the filtered rows. Order: the ones
 * an admin looks for first, then pending.
 */
const ORDER: readonly AccountStatus[] = [
  "ACTIVE",
  "SUSPENDED",
  "DEACTIVATED",
  "PENDING_VERIFICATION",
];

export function accountOptions(
  users: readonly { accountStatus: AccountStatus }[] | undefined,
  label: (status: (typeof ACCOUNT_STATUSES)[number]) => string,
): { value: string; label: string }[] {
  return ACCOUNT_STATUSES.toSorted((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map((s) => {
    const text = label(s);
    if (!users) return { value: s, label: text };
    const count = users.filter((u) => u.accountStatus === s).length;
    return { value: s, label: `${text} (${count})` };
  });
}
