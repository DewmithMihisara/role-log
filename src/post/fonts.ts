import { Londrina_Solid } from "next/font/google";

/** Looks like letters cut out by hand. Served from our own site, like the app font. */
const londrina = Londrina_Solid({ weight: "900", subsets: ["latin"], preload: false });

export const posterFont = londrina.style.fontFamily;
