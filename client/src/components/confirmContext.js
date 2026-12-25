import { createContext, useContext } from "react";

export const ConfirmContext = createContext(null);

/** Asks a yes/no question in the app's own dialog. Falls back to window.confirm outside the provider. */
export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  return confirm || (async ({ title, description }) => window.confirm([title, description].filter(Boolean).join("\n\n")));
}
