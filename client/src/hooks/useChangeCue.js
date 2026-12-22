import { useState } from "react";

/**
 * For a badge whose value can change in place (an order's status after an update).
 * Returns a key that remounts the badge on each change and whether to play the change cue.
 * The first value never animates, so lists that load or filter stay still.
 */
export function useChangeCue(value) {
  const [first] = useState(value);
  return { key: value, changed: value !== first };
}
