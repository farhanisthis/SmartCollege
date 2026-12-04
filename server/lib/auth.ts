import bcrypt from "bcrypt";

export async function matchesPassword(candidate: string, stored: string) {
  // Preserve existing plaintext accounts until their passwords are migrated.
  if (!/^\$2[abxy]?\$/.test(stored)) return candidate === stored;
  return bcrypt.compare(candidate, stored).catch(() => false);
}
