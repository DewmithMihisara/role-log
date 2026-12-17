import { DM_Sans, DM_Serif_Display } from "next/font/google";

/** Fonts of the Cards template. Served from our own site, like the app font. */
const sans = DM_Sans({ subsets: ["latin"], preload: false });
const serif = DM_Serif_Display({ weight: "400", subsets: ["latin"], preload: false });

export const cardSans = sans.style.fontFamily;
export const cardSerif = serif.style.fontFamily;
