import { StyleSheet } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

/** The pitch as in 365, measured from it: every number here is in units of this drawing. */
export const PITCH = { w: 1038, h: 973 };
const GRASS = 'M147 0H890L1038 344V973H0V344Z';
/** Where the stripes change, from the far end to the near one. The first is the lighter green. */
const EDGES = [0, 28, 59, 91, 125, 162, 202, 245, 292, 343, 399, 471, 536, 610, 697, 793, PITCH.h];
const DARK = EDGES.flatMap((y, i) => (i % 2 && i < EDGES.length - 1 ? [`M0 ${y}H${PITCH.w}V${EDGES[i + 1]}H0Z`] : []));
const FAR = 'M210 26H827M321 26L300 116H736L715 26M428 26L425 54H611L609 26M441 116Q519 150 597 116M227 26Q223 36 205 36M810 26Q814 36 832 36';
const MIDDLE = 'M210 26L9 795M827 26L1029 795M139 294H897';
const NEAR = 'M7 795H1031M151 795L203 550H833L885 795M351 795L359 703H676L685 795M441 550Q520 466 599 550M15 766Q45 768 45 795M1023 766Q993 768 993 795';
export const Pitch = () => (
  <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${PITCH.w} ${PITCH.h}`}>
    <Path d={GRASS} fill="#31813f" />
    {/* The stripes stop where the grass does. */}
    {DARK.map((d) => <Path key={d} d={d} fill="#2e7a3c" />)}
    <Path d="M0 0H147L0 344ZM1038 0H890L1038 344Z" fill="#000" />
    <G fill="none" stroke="#ffffff" strokeOpacity={0.4}><Path d={FAR} strokeWidth={2.5} /><Path d={MIDDLE} strokeWidth={4} /><Path d={NEAR} strokeWidth={5} /><Ellipse cx={519} cy={299} rx={117} ry={78} strokeWidth={3} /></G>
    <G fill="#ffffff" fillOpacity={0.4}><Circle cx={520} cy={85} r={4.5} /><Circle cx={518} cy={294} r={6} /><Ellipse cx={520} cy={627} rx={8} ry={7} /></G>
  </Svg>
);
/** The middle of a player's picture, as parts of the pitch. line: 0 our goal, 100 the far end. side: 0 left, 100 right. */
export const spot = (line: number, side: number) => ({ x: (524.5 + ((side - 50) / 50) * (471 - 1.8 * line)) / PITCH.w, y: (746 - 7.85 * line) / PITCH.h });
