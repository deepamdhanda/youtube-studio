// Free fonts (SIL Open Font Licence) bundled with the engine, so parallel renders never wait for a font server.
import "@fontsource/mukta/400.css"; import "@fontsource/mukta/700.css"; import "@fontsource/mukta/800.css";
import "@fontsource/poppins/500.css"; import "@fontsource/poppins/700.css"; import "@fontsource/poppins/800.css";
import "@fontsource/baloo-2/500.css"; import "@fontsource/baloo-2/700.css"; import "@fontsource/baloo-2/800.css";
import "@fontsource/hind/500.css"; import "@fontsource/hind/700.css";
import "@fontsource/inter/500.css"; import "@fontsource/inter/800.css";
import "@fontsource/anton/400.css";
import { continueRender, delayRender } from "remotion";
export const FONTS = ["Mukta", "Poppins", "Baloo 2", "Hind", "Inter", "Anton"];
const DEVA = new Set(["Mukta", "Poppins", "Baloo 2", "Hind"]);
/** A font list that always has Hindi letters behind it. */
export const stack = (f?: string) => { const a = FONTS.includes(f || "") ? f! : "Mukta"; return `"${a}"${DEVA.has(a) ? "" : ', "Mukta"'}, "Noto Sans Devanagari", "Noto Color Emoji", sans-serif`; };
if (typeof document !== "undefined") {
  const h = delayRender("fonts", { timeoutInMilliseconds: 60000 });
  Promise.all(["Mukta", "Poppins", "Baloo 2", "Hind", "Inter", "Anton"].flatMap((f) => ["500", "800"].flatMap((w) => ["Aa1", "क"].map((t) => document.fonts.load(`${w} 40px "${f}"`, t).catch(() => null))))).then(() => continueRender(h));
}
