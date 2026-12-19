// An invite link is the app's address plus ?join=CODE. The code is kept on the phone
// so it survives creating an account, and is used once signed in.
const KEY = "prove-it-join";

export const inviteLink = (code: string) => `${location.origin}${import.meta.env.BASE_URL}?join=${code}`;

export function saveInviteFromUrl() {
  const code = new URLSearchParams(location.search).get("join");
  if (!code) return;
  try {
    localStorage.setItem(KEY, code);
    history.replaceState(null, "", import.meta.env.BASE_URL);
  } catch {
    // Storage blocked: the code stays in the address and can be typed in by hand.
  }
}

export function takeInvite() {
  try {
    const code = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    return code;
  } catch {
    return null;
  }
}
