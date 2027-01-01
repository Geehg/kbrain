import type { LedSignal } from './kine-led';

// Camera targets use the same millimetre coordinates as the physical model.
// Interpolate angles, not Cartesian positions, so the camera orbits outside
// the case when travelling from the top to the underside.
type Shot = { title: string; heading: string; detail: string; spec: string; focus: [number, number, number]; azimuth: number; polar: number; distance: number; aperture: number };
// Technical copy follows LUMINKEY's product specifications. LED choreography
// is explicitly a screen simulation, not a claim about programmable hardware.
export const TOUR_SHOTS: readonly Shot[] = [
  { title: '전체 실루엣', heading: 'NOVA KINE', detail: 'Four interchangeable plates give you seven layouts.', spec: 'TRI-MODE KEYPAD', focus: [0, 12, 0], azimuth: .5, polar: .72, distance: 300, aperture: .00004 },
  { title: '키캡 · 곡면과 투명 소재', heading: 'Frosted Keycaps', detail: 'Blank PBT caps sit on Astral switches. Remap each key in VIA.', spec: 'PBT FROST · TOP MOUNT', focus: [-14, 24, 0], azimuth: .15, polar: .48, distance: 185, aperture: .00035 },
  { title: 'E0 휠 · 금속 가공 질감', heading: 'Horizontal Roller', detail: 'Turn the ridged wheel to adjust volume or scroll through a page.', spec: 'E0 ENCODER', focus: [42.4, 18, 43.5], azimuth: 1, polar: .85, distance: 115, aperture: .00055 },
  { title: '매립형 LED · 렌즈 디테일', heading: 'Status Lights', detail: 'Two recessed LEDs show Num Lock and connection mode.', spec: 'DUAL RGB INDICATORS', focus: [42.2, 15.4, 61.6], azimuth: 1.1, polar: .65, distance: 95, aperture: .0006 },
  { title: '보조 키 · 알루미늄 프레임', heading: 'Dock Buttons', detail: 'Three side keys control playback. Assign your own shortcuts in VIA.', spec: 'PREVIOUS · PAUSE · NEXT', focus: [42, 15, -6], azimuth: 1.6, polar: .85, distance: 175, aperture: .00022 },
  { title: 'USB-C · 측면 프로파일', heading: 'USB-C Port', detail: 'Plug in for wired use or switch to Bluetooth or 2.4 GHz wireless.', spec: 'TRI-MODE CONNECTION', focus: [-11.4, 8, -68], azimuth: 3.14, polar: 1.42, distance: 230, aperture: .00016 },
  { title: '뒷면 · 명판과 전원 스위치', heading: 'Power Switch', detail: 'The switch on the base controls wireless power.', spec: '3,000 mAh BATTERY', focus: [0, 4, 0], azimuth: 3.9, polar: 2.65, distance: 300, aperture: .00008 },
  { title: '플로팅 · 반사광과 윤곽', heading: 'Aluminum Case', detail: 'Machined from 6063 aluminum with an anodized finish.', spec: '111.65 × 136.01 × 24.5 mm', focus: [0, 12, 0], azimuth: 5.4, polar: 1.05, distance: 310, aperture: .00004 },
];
export const TOUR_SHOT_SECONDS = 8;
export const TOUR_DURATION = TOUR_SHOTS.length * TOUR_SHOT_SECONDS;
// Screen-only art direction, deliberately independent of device telemetry and
// saved LED preferences. A separate pair accompanies each camera chapter.
const TOUR_LED_PAIRS: readonly [LedSignal, LedSignal][] = [
  [{ color: '#eff8ff', pattern: 'steady' }, { color: '#00ddd0', pattern: 'spectrum' }],
  [{ color: '#168cff', pattern: 'breathe' }, { color: '#9959ff', pattern: 'breathe' }],
  [{ color: '#ffb13c', pattern: 'steady' }, { color: '#12d5ca', pattern: 'breathe' }],
  [{ color: '#eff8ff', pattern: 'steady' }, { color: '#00ddd0', pattern: 'spectrum' }],
  [{ color: '#18d96f', pattern: 'breathe' }, { color: '#268bff', pattern: 'breathe' }],
  [{ color: '#ff7140', pattern: 'warning' }, { color: '#eff8ff', pattern: 'steady' }],
  [{ color: '#9959ff', pattern: 'breathe' }, { color: '#268bff', pattern: 'steady' }],
  [{ color: '#12d5ca', pattern: 'steady' }, { color: '#00ddd0', pattern: 'spectrum' }],
];
export function sampleKineTourLeds(seconds: number) {
  const time = ((seconds % TOUR_DURATION) + TOUR_DURATION) % TOUR_DURATION;
  return TOUR_LED_PAIRS[Math.floor(time / TOUR_SHOT_SECONDS)];
}
export function sampleKineTour(seconds: number, aspect: number) {
  const time = ((seconds % TOUR_DURATION) + TOUR_DURATION) % TOUR_DURATION;
  const index = Math.floor(time / TOUR_SHOT_SECONDS);
  const a = TOUR_SHOTS[index], b = TOUR_SHOTS[(index + 1) % TOUR_SHOTS.length];
  // A readable four-second hold, followed by a smooth four-second move.
  const phase = time % TOUR_SHOT_SECONDS;
  const progress = Math.max(0, Math.min(1, (phase - 4) / 4));
  const t = (1 - Math.cos(progress * Math.PI)) / 2;
  const mix = (x: number, y: number) => x + (y - x) * t;
  const delta = Math.atan2(Math.sin(b.azimuth - a.azimuth), Math.cos(b.azimuth - a.azimuth));
  return {
    index, title: a.title,
    // Fade copy away during camera travel; driven by the same paused clock.
    copyOpacity: Math.min(1, phase / .6) * (1 - Math.max(0, Math.min(1, (phase - 4) / .8))),
    chapterProgress: phase / TOUR_SHOT_SECONDS,
    aperture: mix(a.aperture, b.aperture),
    focus: a.focus.map((n, i) => mix(n, b.focus[i])) as [number, number, number],
    azimuth: a.azimuth + delta * t,
    polar: mix(a.polar, b.polar),
    distance: mix(a.distance, b.distance) * Math.max(1, .9 / Math.max(.2, aspect)),
  };
}
