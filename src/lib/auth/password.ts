/**
 * Client mirror of the approved Server password policy
 * (server/src/auth/password.ts). The assignment's minimum rule (6+ chars with
 * upper/lower) is subsumed by this stricter policy, which the Server enforces
 * authoritatively.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 256;

export const PASSWORD_POLICY_DESCRIPTION =
  "Password must be 8-256 characters and include at least one lowercase letter, one uppercase letter, and one symbol.";

export function getPasswordPolicyIssues(password: string): string[] {
  const issues: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) {
    issues.push(
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`,
    );
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    issues.push(
      `Password must be at most ${PASSWORD_MAX_LENGTH} characters long.`,
    );
  }
  if (!/[a-z]/.test(password)) {
    issues.push("Password must include at least one lowercase letter.");
  }
  if (!/[A-Z]/.test(password)) {
    issues.push("Password must include at least one uppercase letter.");
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    issues.push("Password must include at least one symbol.");
  }
  return issues;
}

export function isValidPassword(password: string): boolean {
  return getPasswordPolicyIssues(password).length === 0;
}
