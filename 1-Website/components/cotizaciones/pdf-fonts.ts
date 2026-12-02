// Registro de fuentes para react-pdf. Se ejecuta solo en el navegador, al
// generar el PDF. Los TTF viven en /public/fonts (Poppins y JetBrains Mono, OFL).

import { Font } from "@react-pdf/renderer";

let registered = false;

export function registerPdfFonts() {
  if (registered) return;
  registered = true;

  Font.register({
    family: "Poppins",
    fonts: [
      { src: "/fonts/Poppins-Regular.ttf", fontWeight: 400 },
      { src: "/fonts/Poppins-Medium.ttf", fontWeight: 500 },
      { src: "/fonts/Poppins-SemiBold.ttf", fontWeight: 600 },
      { src: "/fonts/Poppins-Bold.ttf", fontWeight: 700 },
      { src: "/fonts/Poppins-ExtraBold.ttf", fontWeight: 800 },
    ],
  });

  Font.register({
    family: "JetBrains Mono",
    fonts: [
      { src: "/fonts/JetBrainsMono-Regular.ttf", fontWeight: 400 },
      { src: "/fonts/JetBrainsMono-Medium.ttf", fontWeight: 500 },
    ],
  });

  // Sin guiones automáticos: en español queda mejor cortar solo en espacios.
  Font.registerHyphenationCallback((word) => [word]);
}
