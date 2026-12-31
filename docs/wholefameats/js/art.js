// The site's colours and drawings: every chapter has a tone (css/site.css, [data-tone]) and one drawing, worn by its
// tile on Home, its heading in Browse and the top of its recipes. A drawing is a list of flat shapes on a 120 by
// 120 square: [fill, path, opacity] for a filled one, [colour, path, opacity, line width] for a drawn line. The light
// comes from the upper left. A chapter with none of its own (one a visitor made up) gets a plate, on the plain tone.
import { SVG_NS } from "./dom.js";
import { chapterOf } from "./lib.js";

const oval = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0z`;
const dot = (x, y, r) => oval(x, y, r, r);
const INK = "#2a1712", WHITE = "#ffffff";
const shade = (d, o = 0.16) => [INK, d, o];
const light = (d, o = 0.55) => [WHITE, d, o];
const floor = (w = 46, y = 109) => shade(oval(62, y, w, 6), 0.18);

const EGG = "M56 15c19-5 30 7 41 18s20 27 9 44-27 13-41 21-35 10-47-7-15-29-7-47 26-24 45-29z";
const BOWL = "M10 56h100c0 26-15 41-34 48v5H44v-5C25 97 10 82 10 56z";
const BOWL_SHADE = "M78 56h32c0 26-15 41-34 48v5H62c14-10 17-30 16-53z";
const DRUMSTICK = "M70 17c24-5 42 14 37 38-5 21-25 28-41 31-8 1-14 9-21 7-8-2-11-8-9-15 3-8 10-10 11-19 3-20 6-38 23-42z";
const CARROT = "M77 39c11 8 10 21-1 30L22 110c-6 4-11-1-7-7l31-56c7-12 21-15 31-8z";
const LOAF = "M10 72c0-24 22-40 50-40s50 16 50 40-20 34-50 34-50-10-50-34z";
const BOTTLE = "M42 34h36c8 8 11 16 11 27v40c0 6-4 9-9 9H40c-5 0-9-3-9-9V61c0-11 3-19 11-27z";
const GARLIC = "M60 10c2 15 4 21 14 29 19 13 32 25 28 45-4 17-21 24-42 24s-38-7-42-24c-4-20 9-32 28-45 10-8 12-14 14-29z";
const RING = "M60 18a46 44 0 1 0 0 88a46 44 0 1 0 0-88zM60 48a15 13 0 1 1 0 26a15 13 0 1 1 0-26z";
const ICING = "M60 16c26 0 44 16 45 38 0 9-3 16-8 15-6-1-7 9-14 9s-8-6-14-5-6 9-13 8-6-8-12-9-7 6-13 3-4-9-9-10-8-5-8-12c1-22 20-37 46-37zM60 46a15 13 0 1 0 0 26a15 13 0 1 0 0-26z";

const LOOKS = {
  "Brekky": ["yolk", [
    shade("M60 21c19-5 30 7 41 18s20 27 9 44-27 13-41 21-35 10-47-7-15-29-7-47 26-24 45-29z"), [WHITE, EGG],
    ["#e9dccb", "M106 77c-10 17-27 13-41 21s-35 10-47-7c14 6 28 0 42-6s36-6 46-30c4 7 5 14 0 22z", 0.8],
    ["#ff8f1c", dot(58, 57, 23)], ["#e56f0c", "M80 50c5 16-6 31-22 30-9 0-16-5-20-12 20 8 38-2 42-18z", 0.75], light(oval(50, 48, 7, 5), 0.85)]],
  "Bites": ["shrimp", [
    floor(48, 107), ["#dc9330", "M28 74L90 92", 1, 27], ["#b06a18", "M26 84L88 101", 0.55, 8], ["#ffcf87", "M30 65L78 79", 1, 4], ["#b06a18", "M44 66c6 8 6 18 0 25M60 70c6 8 6 18 0 26", 0.8, 3],
    [WHITE, dot(91, 92, 12.5)], ["#7fb63a", dot(91, 92, 8.5)], ["#ff7d26", "M87 89l4 2M92 96l3-3M94 87l1 2", 1, 4],
    ["#eba63f", "M30 56L88 34", 1, 27], ["#b06a18", "M36 65L93 43", 0.55, 8], ["#ffd894", "M29 46L76 29", 1, 4], ["#b06a18", "M44 38c8 6 11 14 8 24M60 32c8 6 11 14 8 24", 0.8, 3],
    [WHITE, dot(89, 34, 12.5)], ["#7fb63a", dot(89, 34, 8.5)], ["#ff7d26", "M85 31l4 2M90 38l3-3M92 29l1 2", 1, 4]]],
  "Soups & Salads": ["peach", [
    floor(40, 111), [WHITE, BOWL], shade(BOWL_SHADE, 0.13), ["#e8432c", "M12 70h96c-1 4-2 8-4 11H16c-2-3-3-7-4-11z"],
    [WHITE, oval(60, 56, 50, 13)], ["#d9381f", oval(60, 57, 43, 9)], ["#ffb347", "M24 59c8 5 20 7 36 7s28-2 36-7c-6-7-20-5-30-3s-28-6-42 3z", 0.8],
    ["#2f7d32", "M52 54c4-6 12-7 18-3-4 5-12 7-18 3zM66 60c3-4 9-5 13-2-3 4-9 5-13 2z"], [WHITE, "M44 34c-8-8 8-14 0-24M62 36c-8-8 8-14 0-26M80 34c-8-8 8-14 0-24", 0.85, 5]]],
  "Sammies & Burgs": ["sky", [
    floor(50, 110), ["#e8963a", "M14 88h92v7c0 8-6 13-14 13H28c-8 0-14-5-14-13z"], ["#5c2d1c", "M12 72h96c5 0 7 3 7 8s-2 9-7 9H12c-5 0-7-4-7-9s2-8 7-8z"],
    ["#ffcb3d", "M10 66h100l-14 7-12 11-14-11H10z"], ["#5fb548", "M8 58c8-4 96-4 104 0 5 4 1 11-5 11s-7-4-13-4-7 5-13 5-8-5-14-5-8 5-14 5-8-5-14-5-7 5-13 5-7-4-13-4-9-5-5-8z"],
    ["#f0a047", "M12 57c0-26 20-42 48-42s48 16 48 42c0 3-96 3-96 0z"], ["#d97f28", "M82 20c16 7 26 20 26 37 0 2-34 3-56 2 26-3 38-16 30-39z", 0.8],
    ["#fff0d2", "M38 30l7-3M54 24l7 1M70 32l6 3M48 41l7-1M30 44l5-4M88 42l4 4", 1, 4.5]]],
  "Noods & Rice": ["chili", [
    floor(40, 111), ["#f2c18a", "M64 60L104 4M76 62L117 14", 1, 5], ["#ffd45e", "M16 58c2-22 22-32 44-32s42 10 44 32z"],
    ["#e39f22", "M22 54c6-14 18-20 30-14s14 10 8 16M36 34c14-6 30 0 32 14M60 28c18 2 32 12 34 28M48 56c2-10 16-16 30-8", 1, 3.5],
    [WHITE, "M68 46c8-7 22-4 26 4-6 8-20 8-26-4z"], ["#ff8f1c", oval(81, 49, 7, 4.5)], ["#2f7d32", "M30 46l6 3M50 34l6-2M40 52l5-3", 1, 4.5],
    [WHITE, BOWL], ["#2b5fa8", "M12 68h96c-1 5-3 9-5 13H17c-2-4-4-8-5-13z"], shade(BOWL_SHADE, 0.14)]],
  "Proteins": ["lilac", [
    shade("M75 24c24-5 42 14 37 38-5 21-25 28-41 31-10 2-20 12-32 20l-12-10c14-14 24-24 25-37 3-20 6-38 23-42z", 0.14),
    ["#fff6ea", "M44 76l10 10-20 18c3 7-6 13-11 7-7 3-13-5-8-10-6-5 1-14 8-10z"], ["#d8741f", DRUMSTICK], ["#a84f12", "M100 30c12 18 6 44-14 50-14 5-24 6-32 13-6 1-12-1-16-6 14 0 20-9 32-15 20-9 32-22 30-42z", 0.7],
    ["#ffb765", "M58 44c2-10 7-17 16-18", 1, 6], ["#ffb765", dot(56, 55, 3)], ["#7d3a0c", "M80 46l4 2M72 60l4 1M88 58l3-2", 0.6, 3.5]]],
  "Veggies & Sides": ["oat", [
    ["#1f7a3d", "M72 46C66 28 70 14 82 6c4 12 4 22-2 36 6-14 16-22 32-22-3 14-12 22-28 26 12-2 22 0 30 8-14 8-28 6-40-4z"], ["#2f9a50", "M78 42c2-12 4-22 4-30M82 46c8-8 16-14 24-20", 1, 3],
    shade("M81 45c11 8 10 21-1 30L30 113c-6 4-11-1-7-7z", 0.14), ["#ff7d26", CARROT], ["#d95a0c", "M84 50c2 8-1 14-8 19L22 110c-3 2-6 2-8 0 26-14 52-32 70-60z", 0.75],
    ["#c44e08", "M50 48l10 7M40 66l12 8M62 40l6 5M32 82l8 6", 1, 3.5]]],
  "Bread & Dough": ["butter", [
    floor(48, 108), ["#c66f24", LOAF], ["#93480f", "M100 50c8 8 10 14 10 22 0 24-20 34-50 34-22 0-38-5-46-17 44 10 84-2 86-39z", 0.7],
    ["#ffe9bd", "M30 80c0-16 6-30 16-38 4 12 0 28-16 38zM54 84c0-18 6-34 17-42 4 14-1 32-17 42zM80 82c0-14 5-26 14-33 4 11 0 24-14 33z"], ["#e8a04e", "M18 66c3-10 9-17 18-22", 1, 5]]],
  "Sauce": ["fig", [
    floor(34, 111), ["#a82513", "M54 6h12l5 22H49z"], ["#ffffff", "M44 26h32v9H44z"], ["#e23a22", BOTTLE], ["#a82513", "M74 34h4c8 8 11 16 11 27v40c0 6-4 9-9 9H60c12-6 16-20 16-40 0-14 0-26-2-36z", 0.65],
    [WHITE, "M31 60h58v32H31z"], shade("M76 60h13v32H76z", 0.12), ["#e23a22", "M46 82c10 2 22-2 26-12 4 12-10 22-26 12z"], ["#2f7d32", "M72 71c0-4 2-6 6-7", 1, 3.5], ["#ff8a72", "M41 41c-2 4-3 8-3 13", 1, 4]]],
  "Staples": ["garlic", [
    floor(40, 109), ["#fff8ee", GARLIC], ["#cbb5dd", "M66 26c4 8 8 13 14 17 18 12 26 24 22 41-4 17-21 24-42 24-8 0-14-1-20-3 30-4 44-20 40-42-2-14-12-22-14-37z", 0.75],
    ["#b296c9", "M60 34c-16 14-22 40-14 68M60 34c16 14 22 40 14 68M52 34c-20 12-30 30-26 52", 1, 3], ["#c9a66b", "M46 108c4 4 24 4 28 0z"], ["#e6d6b8", "M60 10c0 8 0 12-1 18", 1, 4]]],
  "Drinks": ["blueberry", [
    floor(32, 111), [WHITE, "M56 66h8v36h-8zM36 102h48c4 0 5 8 0 8H36c-5 0-4-8 0-8z"], [WHITE, "M12 20h96L64 72h-8z", 0.55], ["#ff4f74", "M24 33h72L63 71h-6z"], ["#c92c55", "M78 33h18L63 71h-4c10-10 17-22 19-38z", 0.7],
    ["#ff9ab0", oval(60, 33, 36, 4)], ["#7a4a1e", "M46 40L94 8", 1, 3], ["#7fa62e", dot(62, 30, 9)], ["#d9381f", dot(58, 33, 3)], [WHITE, "M22 25l10 11", 0.9, 4]]],
  // no chapter: a meal, wherever one is listed
  "Meals": ["butter", [
    floor(48, 110), ["#fff3dc", "M36 50L24 20M52 43L46 11M68 42L70 10", 1, 8], [WHITE, oval(60, 97, 54, 10)], ["#d9d3cb", "M6 97c0 6 24 10 54 10s54-4 54-10c-8 5-30 7-54 7S14 102 6 97z"],
    ["#8f4a20", "M14 78c-3-24 16-42 44-42 24 0 42 10 47 28 4 16-4 34-20 36H34C22 100 15 90 14 78z"], ["#6b3212", "M14 78c10 9 34 11 54 9l6 13H34C22 100 15 90 14 78z", 0.7],
    ["#c9793a", "M26 56c6-8 16-12 28-12", 1, 5], ["#ffe3b3", "M38 41c-6 17-6 40 0 58M55 38c-5 18-5 42 0 61", 1, 3],
    ["#ffe3b3", oval(87, 73, 20, 26)], ["#d8392f", oval(87, 73, 15, 21)], ["#f4756a", oval(86, 74, 9, 14)],
    ["#2f8f4a", "M12 97c8-5 18-6 28-3M18 95l-3-7M25 93l-1-7M32 93l3-6", 1, 3.5], ["#e23a22", dot(46, 97, 4)], ["#e23a22", dot(54, 100, 3.5)]]],
  // no chapter: a taste test on the calendar, a can that will not say what is in it
  "Taste tests": ["secret", [
    floor(33, 111), ["#1d1512", "M36 24h48l5 10v66l-5 9H36l-5-9V34z"], ["#4a3a33", "M36 24h48l5 10H31zM31 100h58l-5 9H36z"], shade("M78 34h11v66H78z", 0.3),
    [WHITE, oval(60, 24, 24, 5)], ["#cfc7c0", oval(60, 24, 17, 3)], [WHITE, "M49 57c0-15 23-15 23 0 0 9-12 9-12 19", 1, 7], [WHITE, dot(60, 89, 4.6)]]],
  "Treats": ["bubblegum", [
    shade("M65 24a46 44 0 1 0 0 88a46 44 0 1 0 0-88zM65 54a15 13 0 1 1 0 26a15 13 0 1 1 0-26z", 0.14), ["#d58a3c", RING], ["#5b2b1a", ICING], ["#3f1b0f", "M92 26c9 8 13 18 13 28 0 9-3 16-8 15-6-1-7 9-14 9-3 0-5-1-7-2 16-8 22-28 16-50z", 0.6],
    ["#ff8fc0", "M34 36l7-3M58 26l7 3M28 54l3 7", 1, 5], ["#ffd45e", "M46 28l3 6M78 34l6 5M42 74l7 2", 1, 5], ["#7fe0cf", "M88 54l2-7M72 28l5-4M34 46l6 4", 1, 5], [WHITE, "M66 38l7-1M82 64l5-4M22 46l4-5", 1, 5]]],
};
const PLATE = ["plain", [shade(oval(64, 66, 40, 40), 0.16), [WHITE, dot(60, 60, 40)], ["#e4dcd5", dot(60, 60, 27)], [WHITE, dot(59, 59, 25)],
  [INK, "M10 14v26M4 14v16a6 6 0 0 0 12 0V14M10 40v66M112 106V14c-7 6-9 24-7 44h7", 1, 4]]];

// A dish that its chapter's drawing would call something it is not (a carrot on the mash) has one of its own, by its id,
// on its chapter's tone.
const DISHES = {
  "mashed-potatoes": ["oat", [
    ["#2a1712", "M20 111a40 6 0 1 0 80 0a40 6 0 1 0 -80 0z", 0.18], ["#ffdf86", "M14 58c0-14 10-16 18-22 6-5 8-16 24-17 14-1 18 8 28 12 14 5 22 12 22 27z"], ["#edbb4a", "M106 58c0-15-8-22-22-27-6-2-10-6-15-9 4 12 18 14 16 36z", 0.75],
    ["#c98f1f", "M30 50c10-8 24-6 30-14M58 54c10-2 18-6 22-14", 0.8, 3], ["#fff6d6", "M50 24l18-4 6 12-19 5z"], ["#e8a33c", "M55 37l19-5c4 4 2 8-2 12-4-5-12-2-17-7z", 0.9],
    ["#8a4a1c", "M31 44a7 4.5 0 1 0 14 0a7 4.5 0 1 0 -14 0z", 1, 3.2], ["#8a4a1c", "M81 46a7 4.5 0 1 0 14 0a7 4.5 0 1 0 -14 0z", 1, 3.2], ["#8a4a1c", "M66 54a6 3.5 0 1 0 12 0a6 3.5 0 1 0 -12 0z", 1, 3],
    ["#3f8f3a", "M26 54l4-3M48 46l4 2M80 38l4 2M96 54l3-3", 1, 3.5], ["#ffffff", "M10 56h100c0 26-15 41-34 48v5H44v-5C25 97 10 82 10 56z"], ["#2a1712", "M78 56h32c0 26-15 41-34 48v5H62c14-10 17-30 16-53z", 0.13],
    ["#3c78b8", "M12 68h96c-1 5-3 9-5 13H17c-2-4-4-8-5-13z"]]],
  "charred-sprouts-with-bacon-and-dates": ["oat", [
    ["#2a1712", "M8 102a48 8 0 1 0 96 0a48 8 0 1 0 -96 0z", 0.22], ["#c8371f", "M92 66L114 44", 1, 10], ["#e8492f", "M4 66h100c0 24-16 36-50 36S4 90 4 66z"],
    ["#b02c17", "M80 66h24c0 24-16 36-50 36 20-6 27-18 26-36z", 0.7], ["#ff8a6c", "M4 66a50 20 0 1 0 100 0a50 20 0 1 0 -100 0z"], ["#3a231b", "M9 66a45 16.5 0 1 0 90 0a45 16.5 0 1 0 -90 0z"],
    ["#5ca53a", "M15 60a11 10.1 0 1 0 22 0a11 10.1 0 1 0 -22 0z"], ["#3b7d27", "M18.3 61.1q7.7 -9.9 14.3 -4.4M22.7 68.8q1.1 -9.9 11 -7.7", 1, 2.2], ["#a4d667", "M19.9 56.1q2.2 -3.3 5.5 -3.8", 1, 2.4],
    ["#d8e58a", "M71 60a11 9.5 0 1 0 22 0a11 9.5 0 1 0 -22 0z"], ["#5c3a1c", "M71 60a11 9.5 0 1 0 22 0a11 9.5 0 1 0 -22 0z", 1, 2.6], ["#8fae3c", "M82 67.7V55.6M82 62.2l-5.5 -4.4M82 62.2l5.5 -4.4", 1, 2.2],
    ["#d8e58a", "M34 50a12 10.3 0 1 0 24 0a12 10.3 0 1 0 -24 0z"], ["#5c3a1c", "M34 50a12 10.3 0 1 0 24 0a12 10.3 0 1 0 -24 0z", 1, 2.6], ["#8fae3c", "M46 58.4V45.2M46 52.4l-6 -4.8M46 52.4l6 -4.8", 1, 2.2],
    ["#5ca53a", "M55 50a11 10.1 0 1 0 22 0a11 10.1 0 1 0 -22 0z"], ["#3b7d27", "M58.3 51.1q7.7 -9.9 14.3 -4.4M62.7 58.8q1.1 -9.9 11 -7.7", 1, 2.2], ["#a4d667", "M60 46.1q2.2 -3.3 5.5 -3.8", 1, 2.4],
    ["#5ca53a", "M27 70a11 10.1 0 1 0 22 0a11 10.1 0 1 0 -22 0z"], ["#3b7d27", "M30.3 71.1q7.7 -9.9 14.3 -4.4M34.7 78.8q1.1 -9.9 11 -7.7", 1, 2.2], ["#a4d667", "M31.9 66.2q2.2 -3.3 5.5 -3.8", 1, 2.4],
    ["#d8e58a", "M48 69a12 10.3 0 1 0 24 0a12 10.3 0 1 0 -24 0z"], ["#5c3a1c", "M48 69a12 10.3 0 1 0 24 0a12 10.3 0 1 0 -24 0z", 1, 2.6], ["#8fae3c", "M60 77.4V64.2M60 71.4l-6 -4.8M60 71.4l6 -4.8", 1, 2.2],
    ["#5ca53a", "M70 73a9 8.3 0 1 0 18 0a9 8.3 0 1 0 -18 0z"], ["#3b7d27", "M72.7 73.9q6.3 -8.1 11.7 -3.6M76.3 80.2q0.9 -8.1 9 -6.3", 1, 2.2], ["#a4d667", "M74 69.8q1.8 -2.7 4.5 -3.1", 1, 2.4],
    ["#ff9c8f", "M20 72c3-4 6 2 9-2M52 60c3-4 6 2 9-2M70 62c3-4 5 2 8-2", 1, 4.5], ["#6b2f16", "M44 79a6 3.6 0 1 0 12 0a6 3.6 0 1 0 -12 0z"], ["#6b2f16", "M87 68a5 3.6 0 1 0 10 0a5 3.6 0 1 0 -10 0z"],
    ["#6b2f16", "M27 52a5 3.4 0 1 0 10 0a5 3.4 0 1 0 -10 0z"]]],
};

const look = (name) => (Object.hasOwn(LOOKS, name) ? LOOKS[name] : Object.hasOwn(DISHES, name) ? DISHES[name] : PLATE);
// what to draw for a recipe, by name: hand it to art() and toneOf()
export const drawingOf = (r) => (Object.hasOwn(DISHES, r.id) ? r.id : chapterOf(r));
export const toneOf = (chapter) => look(chapter)[0];

export function art(chapter, cls = "") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 120 120");
  svg.setAttribute("class", "art" + (cls ? " " + cls : ""));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const [colour, d, opacity = 1, width = 0] of look(chapter)[1]) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    if (width) {
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", colour);
      p.setAttribute("stroke-width", width);
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
    } else p.setAttribute("fill", colour);
    if (opacity !== 1) p.setAttribute("opacity", opacity);
    svg.append(p);
  }
  return svg;
}

// The chapters' names as Cody wrote them on masking tape, photographed on December 27, 2026, cut out and colored butter: the picture
// in tape/ and its width at 138 high. A chapter with no strip keeps its name in type.
const TAPE = {
  Brekky: ["brekky", 426], Bites: ["bites", 326], "Soups & Salads": ["soups-salads", 690],
  "Sammies & Burgs": ["sammies-burgs", 777], "Noods & Rice": ["noods-rice", 630], Proteins: ["proteins", 517],
  "Veggies & Sides": ["veggies-sides", 730], "Bread & Dough": ["bread-dough", 714], Sauce: ["sauce", 420],
  Staples: ["staples", 544], Drinks: ["drinks", 518], Treats: ["treats", 396]
};

// The strip, with the name beside it for whoever cannot see it; the name shows itself if the picture never comes.
export function tape(chapter) {
  if (!Object.hasOwn(TAPE, chapter)) return [chapter];
  const [file, width] = TAPE[chapter], img = document.createElement("img"), name = document.createElement("span");
  name.className = "offscreen";
  name.textContent = chapter;
  Object.assign(img, { className: "tape", alt: "", width, height: 138, onerror: () => { img.remove(); name.className = ""; } });
  img.src = new URL("../tape/" + file + ".webp", import.meta.url).href; // from this file, so it is found whatever page asks
  return [img, name];
}

// Puts a tone on the page: the strip at the top of the screen and, where a browser colours its own bar, that too.
// With none, the page goes back to plain.
export function wear(tone) {
  document.body.dataset.tone = tone || "none";
  const colour = getComputedStyle(document.body).getPropertyValue("--tone").trim();
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
    if (!m.dataset.plain) m.dataset.plain = m.content;
    m.content = colour || m.dataset.plain;
  }
}
