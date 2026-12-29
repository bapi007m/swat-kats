import type { Mood } from "./core/world";
const m = (top: number, hor: number, bot: number, sun: number, sunDir: [number, number, number], sunPower: number, hemi: number, stars: number, cloud: number, cloudCol: number, fog: number, night: number): Mood => ({ top, hor, bot, sun, sunDir, sunPower, hemi, stars, cloud, cloudCol, fog, night });
export const SKIES = {
  morning: m(0x1f6fc4, 0xbfdcee, 0x5a7a62, 0xffe2b0, [0.55, 0.5, 0.45], 5, 0.5, 0, 0.4, 0xffffff, 0.00018, 0.05),
  gold: m(0x35509a, 0xffb26b, 0x5a4250, 0xffb767, [-0.6, 0.24, -0.7], 4.4, 0.6, 0.1, 0.6, 0xffab7e, 0.0003, 0.55),
  night: m(0x070d2a, 0x2a4378, 0x0c1326, 0xa9c2ff, [0.45, 0.55, -0.6], 1.7, 0.42, 1, 0.35, 0x34507f, 0.00036, 1.2),
  marsh: m(0x1a2f4a, 0x9fae6a, 0x18261f, 0xf5d58a, [-0.5, 0.2, -0.8], 2.6, 0.62, 0.45, 0.6, 0x8b9a6e, 0.0016, 0.9),
  storm: m(0x080d14, 0x25363f, 0x0a1014, 0x8fa9b5, [0.3, 0.5, -0.7], 0.9, 0.4, 0, 1, 0x2b3a42, 0.0009, 1.1),
  ash: m(0x1a0d14, 0x8a3a20, 0x180a0a, 0xff8a50, [0.3, 0.2, -0.9], 2.4, 0.6, 0.1, 1, 0x6a3226, 0.0007, 0.1),
  ember: m(0x160e1c, 0x94401f, 0x1e1214, 0xff9a5c, [-0.55, 0.3, -0.5], 3.4, 0.8, 0.1, 0.95, 0x3c2426, 0.00024, 0.4),
  dark: m(0x03050d, 0x141c38, 0x04060c, 0x7f95d8, [0.4, 0.6, -0.5], 1.1, 0.4, 0.8, 0.7, 0x1a2444, 0.00045, 1.3),
  dawn: m(0x3b66ad, 0xffc9a0, 0x5c5566, 0xffd0a0, [0.75, 0.16, -0.62], 4.2, 0.6, 0.15, 0.5, 0xffc3a8, 0.00025, 0.35),
  alien: m(0x12345a, 0x8fc9a8, 0x24383c, 0xffd59a, [-0.55, 0.36, 0.6], 3.8, 0.6, 0.25, 0.85, 0x6f9c96, 0.00024, 0.55),
  space: m(0x02040a, 0x1a3a66, 0x2a5a96, 0xfff2dc, [-0.853, 0.174, 0.492], 4.6, 0.16, 0, 0, 0x000000, 0, 0),
  under: m(0x0b0f1c, 0x24304c, 0x07080c, 0xbfd0ff, [0.2, 0.8, 0.6], 0.8, 0.5, 0.6, 0.5, 0x24304c, 0.0005, 1),
};
