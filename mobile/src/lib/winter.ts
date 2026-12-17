import { createContext, useContext } from 'react';

/** Set by Screen from the profile, so cards and backdrops can switch to their winter look. */
export const WinterContext = createContext(false);

export const useWinterLook = () => useContext(WinterContext);
