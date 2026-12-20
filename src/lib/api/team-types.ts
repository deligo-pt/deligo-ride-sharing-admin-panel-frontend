import { uuidOr } from "./association-types";
import type { Paged } from "./review-types";

/**
 * The people who work for a fleet (module 5 plan OA3): the API's
 * `FLEET_MANAGER` members, "Team members" here because the menu calls the
 * companies "Fleet Managers". The live list is empty (20 Dec 2026): the row is
 * the guide's owner-side member object, so it is read defensively.
 */
export const MEMBER_STATUSES = [
  "INVITED",
  "PENDING_VERIFICATION",
  "ACTIVE",
  "SUSPENDED",
  "DEACTIVATED",
  "REMOVED",
] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];
export const isMemberStatus = (v: unknown): v is MemberStatus =>
  (MEMBER_STATUSES as readonly unknown[]).includes(v);

/** The guide's 22 permissions, by what they are about. */
export const MEMBER_PERMISSIONS = {
  drivers: [
    "DRIVER_VIEW",
    "DRIVER_INVITE",
    "ASSOCIATION_REVIEW",
    "ASSOCIATION_SUSPEND",
    "ASSOCIATION_REINSTATE",
    "ASSOCIATION_TERMINATE",
    "ASSOCIATION_TERMINATION_CONFIRM",
    "ASSOCIATION_MANAGE",
    "CONTRACT_UPLOAD",
    "CONTRACT_ACCEPT",
  ],
  vehicles: [
    "VEHICLE_VIEW",
    "VEHICLE_CREATE",
    "VEHICLE_UPDATE",
    "VEHICLE_DOCUMENT_MANAGE",
    "VEHICLE_SUSPEND",
    "VEHICLE_DEACTIVATE",
  ],
  assignments: [
    "ASSIGNMENT_VIEW",
    "ASSIGNMENT_CREATE",
    "ASSIGNMENT_UPDATE",
    "ASSIGNMENT_SUSPEND",
    "ASSIGNMENT_REACTIVATE",
    "ASSIGNMENT_TERMINATE",
  ],
} as const;
export type PermissionGroup = keyof typeof MEMBER_PERMISSIONS;
export type MemberPermission = (typeof MEMBER_PERMISSIONS)[PermissionGroup][number];
export const PERMISSION_GROUPS = Object.keys(MEMBER_PERMISSIONS) as PermissionGroup[];
const KNOWN: readonly string[] = Object.values(MEMBER_PERMISSIONS).flat();
export const isMemberPermission = (v: string): v is MemberPermission => KNOWN.includes(v);

/** `suspend` from ACTIVE, `reactivate` from SUSPENDED (deactivating is the owner's own decision). */
export type MemberDecision = "suspend" | "reactivate";
export const canDecideMember = (decision: MemberDecision, status: string) =>
  status === (decision === "suspend" ? "ACTIVE" : "SUSPENDED");

export type TeamMember = {
  id: string;
  /** As sent, so a new status still shows. */
  status: string;
  invitationExpired: boolean;
  permissions: string[];
  user: { id: string; name: string; email: string; phone: string };
  fleet: { id: string; name: string };
  invitedAt: string | null;
  activatedAt: string | null;
  suspendedAt: string | null;
  suspensionReason: string;
  removedAt: string | null;
  removalReason: string;
};
export type TeamFilter = { status?: string; operatorId?: string; page?: number; limit?: number };
export type TeamPage = Paged<TeamMember>;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const date = (v: unknown) => (Number.isFinite(Date.parse(str(v))) ? str(v) : null);

export function teamMemberOf(v: unknown): TeamMember {
  const m = obj(v);
  const u = obj(m.user);
  const o = obj(m.operator);
  return {
    id: str(m.id) || str(m.memberId),
    status: str(m.status),
    invitationExpired: m.invitationExpired === true,
    permissions: [
      ...new Set((Array.isArray(m.permissions) ? m.permissions : []).map(str).filter(Boolean)),
    ],
    user: {
      id: str(u.id),
      name: [str(u.firstName), str(u.lastName)].filter(Boolean).join(" "),
      email: str(u.email) || str(m.email),
      phone: str(u.phone),
    },
    fleet: {
      id: uuidOr(m.operatorId) ?? uuidOr(m.tvdeOperatorId) ?? uuidOr(o.id) ?? "",
      name: str(o.tradingName) || str(o.legalCompanyName),
    },
    invitedAt: date(m.invitedAt),
    activatedAt: date(m.activatedAt),
    suspendedAt: date(m.suspendedAt),
    suspensionReason: str(m.suspensionReason),
    removedAt: date(m.removedAt),
    removalReason: str(m.removalReason),
  };
}
