// vg-film/looks: ten look directions as tokens (MIT).
//
// A look is a starting point: grounds (each a full colour scheme the film rotates through), a type
// voice, a living surface, an object family and a motion character. Shots never name a colour.
const SANS = '"Inter", "Helvetica Neue", Arial, sans-serif';
const SERIF = '"EB Garamond", "Libre Baskerville", "Noto Serif", Georgia, "Liberation Serif", "DejaVu Serif", serif';
// Lining figures: the text serif above often has old-style ones that drop below the line.
const FIGURES = '"Noto Serif Display", "Playfair Display", "Noto Serif", "Liberation Serif", "Times New Roman", "DejaVu Serif", serif';
const MONO = '"JetBrains Mono", "DejaVu Sans Mono", "Liberation Mono", monospace';
const ground = (bg, ink, accent, second, third) => ({ bg, ink, accent, second, third });

export const LOOKS = {
  "cinematic-dark": {
    grounds: [ground("#080B10", "#F4EFE6", "#F0A348", "#27495C", "#B5492F"), ground("#0B0E12", "#F4EFE6", "#F0A348", "#5B3324", "#2F5F6E"), ground("#070A12", "#F4EFE6", "#F0A348", "#2E3A66", "#A4502F")],
    head: { family: SANS, weight: 700, track: -0.02 }, body: { family: SANS, weight: 400 }, small: { family: SANS, weight: 600, track: 0.12, upper: true },
    surface: "horizon", object: "glow", shape: "circle", entry: "letters", stagger: 0.14, rise: 0.8, justify: true, spread: 1.7, energy: 0.8, cuts: ["push", "sweep"], grain: 0.06, vignette: 0.5 },
  "color-block": {
    grounds: [ground("#F4471F", "#16130F", "#FFF4DC", "#FFC21A", "#1F3FE0"), ground("#1F3FE0", "#FFF4DC", "#FFC21A", "#14257F", "#FF5533"), ground("#FFC21A", "#16130F", "#1F3FE0", "#FF7A4D", "#FFF4DC"), ground("#FFF4DC", "#16130F", "#FF5533", "#FFC21A", "#1F3FE0")],
    head: { family: SANS, weight: 900, track: -0.045 }, body: { family: SANS, weight: 600 }, small: { family: SANS, weight: 800 },
    surface: "blocks", object: "flat", shape: "circle", entry: "rise", stagger: 0.07, rise: 0.5, justify: true, spread: 2.4, energy: 1.15, cuts: ["slab", "iris", "carry"], grain: 0.02, vignette: 0 },
  "editorial-light": {
    grounds: [ground("#F5F1E8", "#17181A", "#C0182B", "#D9D2C3", "#51565E"), ground("#EFEAE0", "#17181A", "#C0182B", "#CFC7B6", "#51565E"), ground("#17181A", "#F5F1E8", "#E5414F", "#2B2D31", "#A8A399")],
    head: { family: SERIF, weight: 500, track: -0.02 }, figures: { family: FIGURES, weight: 500, track: -0.03 }, body: { family: SANS, weight: 400 }, small: { family: SANS, weight: 600, track: 0.08, upper: true },
    surface: "columns", object: "line", shape: "circle", entry: "rise", stagger: 0.09, rise: 0.85, justify: false, spread: 1.4, energy: 0.6, cuts: ["carry", "cut"], grain: 0.03, vignette: 0 },
  "paper-print": {
    grounds: [ground("#EFE3CB", "#22304F", "#D8472F", "#E5A93B", "#3F7F7A"), ground("#E3D3B4", "#22304F", "#D8472F", "#3F7F7A", "#E5A93B"), ground("#3F7F7A", "#FBF3E0", "#F0B94A", "#22304F", "#D8472F")],
    head: { family: SANS, weight: 900, track: -0.03, upper: true }, body: { family: SERIF, weight: 500 }, small: { family: SANS, weight: 800, upper: true, track: 0.04 },
    surface: "paper", object: "dots", shape: "circle", entry: "stamp", stagger: 0.12, rise: 0.55, justify: true, spread: 1.9, energy: 0.9, cadence: 12, cuts: ["sheet", "cut"], grain: 0.05, vignette: 0.12 },
  "retro-analog": {
    grounds: [ground("#2A1712", "#F8E6C4", "#F2682C", "#E9B23C", "#2F8F83"), ground("#F2E0BC", "#3A1D14", "#D94F1E", "#E9A52C", "#1F7A70"), ground("#14403B", "#F8E6C4", "#F2A33C", "#F2682C", "#8E2F1C")],
    head: { family: SANS, weight: 900, track: -0.05 }, body: { family: SANS, weight: 500 }, small: { family: MONO, weight: 700, upper: true },
    surface: "stripes", object: "flat", shape: "circle", entry: "rise", stagger: 0.09, rise: 0.6, justify: true, spread: 1.9, energy: 1, cuts: ["slip", "iris"], grain: 0.09, vignette: 0.3 },
  "brutalist-mono": {
    grounds: [ground("#F1F1EC", "#0A0A0A", "#0A0A0A", "#DDF247", "#0A0A0A"), ground("#0A0A0A", "#F1F1EC", "#DDF247", "#F1F1EC", "#3A3A3A"), ground("#DDF247", "#0A0A0A", "#0A0A0A", "#F1F1EC", "#0A0A0A")],
    head: { family: SANS, weight: 900, track: -0.06, upper: true }, body: { family: MONO, weight: 400 }, small: { family: MONO, weight: 700, upper: true },
    surface: "rules", object: "line", shape: "square", entry: "type", stagger: 0.14, rise: 0.14, justify: true, spread: 3, energy: 1.1, cadence: 15, cuts: ["cut", "iris"], grain: 0, vignette: 0 },
  "pastel-playful": {
    grounds: [ground("#FFE3DC", "#38275A", "#FF7A66", "#BFE3D0", "#FFD479"), ground("#DDEBFF", "#38275A", "#6C6BF0", "#FFC9DB", "#FFE08A"), ground("#DDF3E4", "#38275A", "#FF7A66", "#C9C4FF", "#FFD479")],
    head: { family: SANS, weight: 800, track: -0.035 }, body: { family: SANS, weight: 500 }, small: { family: SANS, weight: 700 },
    surface: "blobs", object: "soft", shape: "circle", entry: "pop", stagger: 0.1, rise: 0.7, justify: true, spread: 1.8, energy: 1, cuts: ["iris", "carry"], grain: 0.015, vignette: 0 },
  "luxury-dark": {
    grounds: [ground("#0D1512", "#F0E8D6", "#C9A35A", "#1E3A30", "#7A5C2A"), ground("#15100F", "#F0E8D6", "#C9A35A", "#3C2320", "#7A5C2A"), ground("#0E1016", "#F0E8D6", "#C9A35A", "#262B3D", "#7A5C2A")],
    head: { family: SERIF, weight: 400, track: 0.01 }, figures: { family: FIGURES, weight: 400, track: 0 }, body: { family: SERIF, weight: 400 }, small: { family: SERIF, weight: 500, track: 0.18, upper: true },
    surface: "spotlight", object: "metal", shape: "diamond", entry: "letters", stagger: 0.18, rise: 1.0, justify: false, spread: 1.3, energy: 0.5, cuts: ["sweep"], grain: 0.045, vignette: 0.55 },
  "flat-pop": {
    grounds: [ground("#FFD400", "#141414", "#FF2F6D", "#19B5FE", "#FFFFFF"), ground("#19B5FE", "#141414", "#FFE600", "#FF2F6D", "#FFFFFF"), ground("#FF5C93", "#141414", "#FFE600", "#19B5FE", "#FFFFFF")],
    head: { family: SANS, weight: 900, track: -0.045, upper: true }, body: { family: SANS, weight: 700 }, small: { family: SANS, weight: 900, upper: true },
    surface: "burst", object: "dots", shape: "circle", entry: "stamp", stagger: 0.09, rise: 0.5, justify: true, spread: 2.2, energy: 1.2, sticker: true, cuts: ["iris", "slab", "carry"], grain: 0, vignette: 0 },
  "grainy-gradient": {
    grounds: [ground("#2B1457", "#FFF6EC", "#FFB36B", "#F0476F", "#4F6BFF"), ground("#0F3B57", "#FFF6EC", "#FFC76B", "#19B7A6", "#F0476F"), ground("#5A1230", "#FFF6EC", "#FFB36B", "#FF6A3D", "#7B3BFF")],
    head: { family: SANS, weight: 700, track: -0.04 }, body: { family: SANS, weight: 400 }, small: { family: SANS, weight: 600 },
    surface: "mesh", object: "soft", shape: "circle", entry: "rise", stagger: 0.1, rise: 0.9, justify: true, spread: 1.7, energy: 0.85, cuts: ["push", "carry"], grain: 0.16, vignette: 0.15 },
};
