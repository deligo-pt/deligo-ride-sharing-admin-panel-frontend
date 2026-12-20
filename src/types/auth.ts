import type { RoleId } from "@/config/roles";
import type { AdminStatus } from "./admin";
import type { ISODate } from "./common";

export type SignInInput = { email: string; password: string };

/** Accounts with two-factor get an OTP step; the others are signed in straight away. */
export type SignInResult =
  | { status: "SIGNED_IN"; session: SessionData }
  | { status: "OTP_REQUIRED"; challenge: OtpChallenge }
  | { status: "MFA_SETUP_REQUIRED"; setup: MfaSetup };

/** First sign-in of an admin (real sign-in): the key for their authenticator app. */
export type MfaSetup = {
  enrollmentToken: string;
  email: string;
  secret: string;
  /** What the QR code holds. */
  otpauthUrl: string;
};

/** The recovery codes come once, here. */
export type MfaSetupDone = { recoveryCodes: string[]; session: SessionData };

export type OtpChallenge = {
  id: string;
  /** `TOTP`: the code comes from the admin's authenticator app (real sign-in). */
  method: "EMAIL" | "TOTP";
  /** "an***@deligo.pt" — where the code was "sent", or the account signing in (TOTP). */
  sentTo: string;
  expiresAt: ISODate;
  /** Resend is allowed from this moment; null when nothing is sent (TOTP). */
  resendAt: ISODate | null;
};

/** What the session cookie holds (lib/session.ts `Session`). */
export type SessionData = {
  adminId: string;
  name: string;
  email: string;
  role: RoleId;
  mfa: boolean;
  signedInAt: ISODate;
  /**
   * Real sign-in only (api_plan.md A3): the role the API gave this account.
   * `role` may differ while a Super Admin previews another role.
   */
  accountRole?: RoleId;
};

/** Demo only: the accounts listed on the login page (one per role + two error cases). */
export type DemoAccount = {
  adminId: string;
  name: string;
  email: string;
  roleId: RoleId;
  status: AdminStatus;
  mfaEnabled: boolean;
};

export type PasswordResetRequest = {
  /**
   * Demo only — the real API answers 202 with no body and e-mails the link.
   * Present when the account exists, so the prototype can open the "e-mail".
   */
  demoResetToken?: string;
};

export type ResetTokenInfo = { sentTo: string; expiresAt: ISODate };
