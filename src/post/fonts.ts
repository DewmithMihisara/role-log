import { Antonio, DM_Sans, DM_Serif_Display, Urbanist } from "next/font/google";

/** Fonts of the Cards template. Served from our own site, like the app font. */
const sans = DM_Sans({ subsets: ["latin"], preload: false });
const serif = DM_Serif_Display({ weight: "400", subsets: ["latin"], preload: false });

export const cardSans = sans.style.fontFamily;
export const cardSerif = serif.style.fontFamily;

/** Fonts of the static post. */
const antonio = Antonio({ subsets: ["latin"], preload: false });
const urbanist = Urbanist({ subsets: ["latin"], preload: false });

export const staticTitle = antonio.style.fontFamily;
export const staticText = urbanist.style.fontFamily;
