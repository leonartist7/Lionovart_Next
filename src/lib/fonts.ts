import localFont from "next/font/local";
// Preview only: keep the bundled display face and let browsers load body fonts.
import "./preview-fonts.css";
export const dmSans = { variable: "preview-sans", className: "preview-sans", style: { fontFamily: '"DM Sans", Arial, sans-serif' } };
export const playfairDisplay = { variable: "preview-serif-var", className: "preview-serif", style: { fontFamily: '"Playfair Display", Georgia, serif' } };

// Only weights used in UI (medium/semibold/bold/black→700). Skip 200/300 to cut font bytes.
export const clashDisplay = localFont({
  src: [
    { path: "../fonts/ClashDisplay-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ClashDisplay-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/ClashDisplay-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/ClashDisplay-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-clash-display",
  display: "swap",
});

/** Convenience for `<html className={...}>`. */
export const fontVariables = `${clashDisplay.variable} ${dmSans.variable}`;
