import { describe, expect, test } from "bun:test";
import { canAccessDiagnostics, canProcessNarrative, canAccessFullScreening, canAccessAnalytics, canAccessCrisisProtocols, canAccessAskAI, canReferUpward, canAccessChwDashboard, canManageReferralTargets, canAccessRetainedAudio, canExportFhir, getRoleLabel } from "./permissions";

describe("Ethics Auditor is an oversight-only role", () => {
  const role = "ethics_auditor";
  for (const [name, check] of Object.entries({ canAccessDiagnostics, canProcessNarrative, canAccessFullScreening, canAccessAnalytics, canAccessCrisisProtocols, canAccessAskAI, canReferUpward, canAccessChwDashboard, canManageReferralTargets, canAccessRetainedAudio, canExportFhir })) {
    test(`${name} denies Ethics Auditor operational access`, () => expect(check(role)).toBe(false));
  }
  test("has its own role label", () => expect(getRoleLabel(role)).toBe("Ethics Auditor"));
});