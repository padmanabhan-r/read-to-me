// Each person in a reading room is known by a random key kept in their own
// browser, so nobody makes an account.
const prefix = "read-to-me:member:";

export function newMemberKey() {
  return crypto.randomUUID();
}

export function saveMemberKey(code: string, key: string) {
  localStorage.setItem(prefix + code, key);
}

export function getMemberKey(code: string) {
  const existing = localStorage.getItem(prefix + code);
  if (existing) return existing;
  const key = newMemberKey();
  saveMemberKey(code, key);
  return key;
}

export function errorText(err: unknown) {
  if (err && typeof err === "object" && "data" in err) return String(err.data);
  return "Something went wrong. Please try again.";
}
