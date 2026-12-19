import { reportProblem } from "./sentry";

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
  // A ConvexError carries a message written for people; anything else is a bug.
  if (err && typeof err === "object" && "data" in err) return String(err.data);
  reportProblem("reading", err);
  return "Something went wrong. Please try again.";
}

// Reading rooms this browser has been in, so the home page can lead back.
const roomsKey = "read-to-me:rooms";
export type RememberedRoom = { code: string; readerName: string; role: "reader" | "listener" };

export function rememberedRooms(): RememberedRoom[] {
  try {
    const list = JSON.parse(localStorage.getItem(roomsKey) ?? "[]") as RememberedRoom[];
    return Array.isArray(list) ? list.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function rememberRoom(room: RememberedRoom) {
  const rest = rememberedRooms().filter((r) => r.code !== room.code);
  localStorage.setItem(roomsKey, JSON.stringify([room, ...rest].slice(0, 5)));
}
