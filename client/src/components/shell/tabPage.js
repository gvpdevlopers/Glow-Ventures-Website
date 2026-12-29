import { createContext, useContext } from "react";

// True when the page on screen is one the top bar or the page tabs already name
// (Overview, Orders, Services…). Its page head then keeps the name for screen
// readers only, so the name is not shown twice. Pages under a tab (a record,
// Add user, New order) still show their own title.
export const TabPageContext = createContext(false);
export const useOnTabPage = () => useContext(TabPageContext);
