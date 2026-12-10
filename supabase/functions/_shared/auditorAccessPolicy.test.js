import { expect, test } from "bun:test";
import { isReadOnlyAuditor } from "./auditorAccessPolicy.ts";

test("Ethics Auditor cannot process clinical inputs, including with an additional role", () => {
  expect(isReadOnlyAuditor(["ethics_auditor"])).toBe(true);
  expect(isReadOnlyAuditor(["admin", "ethics_auditor"])).toBe(true);
  expect(isReadOnlyAuditor(["psychiatrist"])).toBe(false);
});