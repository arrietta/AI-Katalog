import Cookies from 'js-cookie';

const KEY = 'unique_id';

function generateId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** Anonymous visitor id used to store favorites without an account. */
export function getUserId() {
  let id = null;
  try {
    id = localStorage.getItem(KEY);
  } catch {
    /* storage unavailable */
  }
  if (!id) {
    // Earlier versions kept the id in a short-lived cookie; adopt it so favorites aren't lost.
    id = Cookies.get(KEY) || generateId();
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* storage unavailable */
    }
  }
  return id;
}
