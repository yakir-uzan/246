import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { C } from './theme';

type P = { size?: number; color?: string; sw?: number };
const line = (d: string, fill = false) => function Line({ size = 26, color = '#fff', sw = 2 }: P) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? color : 'none'} stroke={fill ? 'none' : color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /></Svg>;
};
export const Search = line('M10 3.500a6.500 6.500 0 1 0 0 13a6.500 6.500 0 1 0 0-13M15 15l6 6');
export const Back = line('M20 12H4M11 5l-7 7 7 7');
export const Right = line('m9 5 7 7-7 7');
export const Close = line('M5 5l14 14M19 5L5 19');
export const Plus = line('M12 4v16M4 12h16');
export const Down = line('m5 9 7 7 7-7');
export const Up = line('m5 15 7-7 7 7');
export const Full = line('M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4');
export const Small = line('M9 4v4a1 1 0 0 1-1 1H4M20 9h-4a1 1 0 0 1-1-1V4M15 20v-4a1 1 0 0 1 1-1h4M4 15h4a1 1 0 0 1 1 1v4');
/** The phone, tilted, between the two arrows that turn it. */
/** The sign of picture quality. */
export const Hd = ({ size = 26, color = '#fff', sw = 1.9 }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"><Rect x={2} y={5} width={20} height={14} rx={3.500} /><Path d="M6.500 9.300v5.400M10.500 9.300v5.400M6.500 12h4M14 9.300v5.400h1.100a2.700 2.700 0 0 0 0-5.400z" /></Svg>
);
export const Pause = line('M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', true);
export const Sound = line('M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11');
export const SoundOff = line('M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5');
const ten = (d: string) => function Ten({ size = 30, color = '#fff' }: P) { return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d={d} /><Path d="M9 10.500v5M8 11.200l1-.7M13.800 10.500a1.500 1.500 0 0 1 1.500 1.500v2a1.500 1.500 0 0 1-3 0v-2a1.500 1.500 0 0 1 1.500-1.500z" strokeWidth={1.500} /></Svg>; };
export const Back10 = ten('M4.200 9.500A8.500 8.500 0 1 1 3.500 13M4 4.800v4.900h4.900');
export const Next10 = ten('M19.800 9.500A8.500 8.500 0 1 0 20.500 13M20 4.800v4.900h-4.900');
export const Share = line('M18 2.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 1 0 0-5M6 9.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 1 0 0-5M18 16.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 1 0 0-5M8.200 10.800l7.600-4.500M8.200 13.200l7.600 4.500');
export const Save = line('M12 3.500v11.500M7 10.500l5 5 5-5M4 16.500V19a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-2.500');
export const Bell = line('M12 3c-3.500 0-5.500 2.600-5.500 6v4.500L4.500 17h15l-2-3.500V9c0-3.400-2-6-5.500-6zM10 20h4');
export const BellFull = line('M12 2a1.600 1.600 0 0 0-1.600 1.700C7.700 4.500 6 6.800 6 10v5l-2 2.500V19h16v-1.500L18 15v-5c0-3.200-1.700-5.500-4.400-6.300A1.600 1.600 0 0 0 12 2zM9.800 20a2.200 2.200 0 0 0 4.400 0z', true);
export const Pin = line('M12 21.500C7.500 16.500 5 13 5 9.500a7 7 0 0 1 14 0c0 3.500-2.500 7-7 12zM12 7a2.500 2.500 0 1 0 0 5a2.500 2.500 0 1 0 0-5');
export const Tv = line('M4.500 7h15A1.500 1.500 0 0 1 21 8.500v10a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18.500v-10A1.500 1.500 0 0 1 4.500 7M8 3l4 4 4-4');
export const Play = line('M8 5.200v13.600c0 .9 1 1.400 1.700.9l10-6.800c.7-.4.7-1.400 0-1.800l-10-6.800C9 3.800 8 4.300 8 5.200z', true);
/** Off the pitch, on to it. */
export const WentOff = line('M7.500 2h9v9H22L12 22 2 11h5.500z', true);
export const CameOn = line('M7.500 22h9v-9H22L12 2 2 13h5.500z', true);
/** The pass before a goal. */
export const Boot = ({ size = 10, color = '#151e22' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path transform="rotate(30 12 12)" d="M2.500 6.500c2 1.300 4.500 1.200 6.500-.8l2.500 2.600 3.300 1.700 5 1c2.200.5 2.900 2.300 2.400 5H2.800c-1-3-1.200-6.500-.3-9.500zM2.500 12.500c2.500.8 4 .3 5.500-1M11.500 8.300l-1.300 1.800M14.500 10l-1.200 1.800M5 16.200v2.600M9 16.200v2.200M14.500 16.200v2.200M18.500 16.200v2.600" fill="none" stroke={color} strokeWidth={1.900} strokeLinecap="round" strokeLinejoin="round" /></Svg>
);
const STAR = 'm12 3.200 2.700 5.500 6 .9-4.400 4.200 1.100 6-5.400-2.900-5.400 2.900 1.100-6L3.300 9.600l6-.9z';
export const StarLine = line(STAR);
export const StarFull = line(STAR, true);
export const Star = ({ on, size, color = '#fff' }: P & { on: boolean }) => (on ? <StarFull size={size} color="#ffc917" /> : <StarLine size={size} color={color} />);
export const User = line('M12 1.800a10.200 10.200 0 1 0 0 20.400a10.200 10.200 0 1 0 0-20.400M12 6.100a3.400 3.400 0 1 0 0 6.800a3.400 3.400 0 1 0 0-6.800M5.500 19.500c1-3.300 3.400-5 6.500-5s5.500 1.700 6.500 5');
export const News = line('M5.500 4h13A2.500 2.500 0 0 1 21 6.500v11a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 17.500v-11A2.500 2.500 0 0 1 5.500 4M6.500 8h5v5h-5zM14.500 8.500h3M14.500 12.500h3M6.500 16.500h11');
export const Scores = ({ size = 26, color = '#fff' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.9}><Path d="M3 5h5v14H3M3 12h5M16 5h5v7h-5v7h5" /><Path d="M12 8.500v.01M12 15.500v.01" strokeWidth={2.8} strokeLinecap="round" /></Svg>
);
/* Google's Material Symbols (Apache 2.0). One football everywhere: the sport's mark and the goal. */
const symbol = (d: string, turn = 0) => function Symbol({ size = 22, color = '#fff' }: P) { return <Svg width={size} height={size} viewBox="80 -880 800 800" fill={color}><Path d={d} transform={`rotate(${turn} 480 -480)`} /></Svg>; };
export const Ball = symbol('M480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm200-500 54-18 16-54q-32-48-77-82.5T574-786l-54 38v56l160 112Zm-400 0 160-112v-56l-54-38q-54 17-99 51.5T210-652l16 54 54 18Zm-42 308 46-4 30-54-58-174-56-20-40 30q0 65 18 118.5T238-272Zm242 112q26 0 51-4t49-12l28-60-26-44H378l-26 44 28 60q24 8 49 12t51 4Zm-90-200h180l56-160-146-102-144 102 54 160Zm332 88q42-50 60-103.5T800-494l-40-28-56 18-58 174 30 54 46 4Z');
/** The ball small on white: a heavy ring, the middle patch and the five at the edge. */
export const BallSign = ({ size = 10, color = '#151e22' }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={10.600} fill="#fff" stroke={color} strokeWidth={2.800} /><Path d="M12 7.300l4.500 3.200-1.700 5.300H9.200L7.500 10.500zM8.500 2h7L12 4.800zM22.800 8.500v6.500l-3.100-3zM18.800 20.500l-5 2 1.700-4zM5.200 20.500l5 2-1.700-4zM1.200 8.500v6.500l3.100-3z" fill={color} /></Svg>
);
export const Basket = symbol('M162-520h114q-6-38-23-71t-43-59q-18 29-30.5 61.5T162-520Zm522 0h114q-5-36-17.5-68.5T750-650q-26 26-43 59t-23 71ZM210-310q26-26 43-59t23-71H162q5 36 17.5 68.5T210-310Zm540 0q18-29 30.5-61.5T798-440H684q6 38 23 71t43 59ZM358-520h82v-278q-53 8-98.500 29.500T260-712q39 38 64.500 86.500T358-520Zm162 0h82q8-57 33.500-105.500T700-712q-36-35-81.500-56.500T520-798v278Zm-80 358v-278h-82q-8 57-33.500 105.500T260-248q36 35 81.500 56.500T440-162Zm80 0q53-8 98.500-29.500T700-248q-39-38-64.500-86.500T602-440h-82v278Zm-40-318Zm0 400q-83 0-156-31.500T197-197q-54-54-85.500-127T80-480q0-83 31.500-156T197-763q54-54 127-85.500T480-880q83 0 156 31.500T763-763q54 54 85.500 127T880-480q0 83-31.500 156T763-197q-54 54-127 85.500T480-80Z', 45);
export const FlagIL = ({ size = 22, dim }: { size?: number; dim?: boolean }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" opacity={dim ? 0.6 : 1}><Defs><ClipPath id="fl"><Circle cx="12" cy="12" r="10" /></ClipPath></Defs><G clipPath="url(#fl)"><Path fill="#fff" d="M0 0h24v24H0z" /><Path fill="#0038b8" d="M0 4.500h24v3H0zM0 16.500h24v3H0z" /><Path d="m12 8.800 2.800 4.800H9.200zM12 15.200l-2.800-4.800h5.600z" fill="none" stroke="#0038b8" strokeWidth={0.9} /></G></Svg>
);
export const Cup = line('M7 3.500h10v6a5 5 0 0 1-10 0zM7 5.500H3.500c0 3.200 1.300 5 3.800 5.300M17 5.500h3.500c0 3.200-1.300 5-3.800 5.300M12 14.500V18M8.500 20.500h7L14.500 18h-5z');
/* Match events */
export const Woodwork = ({ size = 17 }: P) => (<Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M3 20V5h18v15" fill="none" stroke="#fff" strokeWidth={2} /><Circle cx="16" cy="10" r="3" fill={C.blue} /></Svg>);
export const Watch = ({ size = 18 }: P) => (<Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#7b93a3" strokeWidth={1.900} strokeLinecap="round"><Circle cx="12" cy="14" r="8.500" /><Path d="M12 14.500V10M12 5.500V2.500M10 2h4M19.500 6l1.300 1.300M4.500 6 3.200 7.300" /></Svg>);
/** A substitution: the one who came on over the one who left, each arrow beside its name. */
export const Swap = () => (
  <Svg width={12} height={32} viewBox="0 0 12 32"><Path d="M6 2 11.500 8H8v7H4V8H.500z" fill={C.green} /><Path d="M6 30 .500 24H4v-7h4v7h3.500z" fill={C.red} /></Svg>
);
/** A goal the video referee took back. */
export const NoGoal = ({ size = 17 }: P) => (
  <Svg width={size * 1.15} height={size * 1.15} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.700} strokeLinecap="round"><Path d="M7 17H4.500A2.500 2.500 0 0 1 2 14.500v-10A2.500 2.500 0 0 1 4.500 2h15A2.500 2.500 0 0 1 22 4.500v10a2.500 2.500 0 0 1-2.500 2.500H17" /><Circle cx="12" cy="9.500" r="4" /><Path d="M7.500 5l9 9" /><Path d="m5.500 18.500 1.700 4 1.700-4M10.200 22.500l1.800-4 1.800 4M15.500 22.500v-4h1.500a1.100 1.100 0 0 1 0 2.200h-1.500l2.600 1.800" strokeWidth={1.400} /></Svg>
);
export const CardMark = ({ color, size = 16 }: { color: string; size?: number }) => (
  <Svg width={size * 0.78} height={size} viewBox="0 0 12 16"><Rect x="0.500" y="0.500" width="11" height="15" rx="2.500" fill={color} /></Svg>
);
/** Went through to the next round. */
export const Through = ({ size = 8 }: P) => <Svg width={size} height={size} viewBox="0 0 16 16"><Circle cx="8" cy="8" r="8" fill={C.blue} /><Path d="m4.400 8.300 2.500 2.500 4.800-5.200" fill="none" stroke="#fff" strokeWidth={1.700} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
/** The wordmark: our own 2, 4 and 6. */
/* The logo, chosen on 26.12.2026: each digit in a 120x145 box, 132 apart, and the live ball resting in the 6. */
const MARK = ['M.54 77.500A60 60 0 1 1 119.460 77.500H93.560A34.500 34.500 0 1 0 26.440 77.500ZM42 77.500H78L35.500 120H120V145H0V119.500Z', 'M60 0H96L18.500 77.500H72V56H97.500V77.500H120V103H97.500V145H72V103H0V60Z', 'M60 0H96L35.600 60.400A34.500 34.500 0 1 0 90 67.500H117.200A60 60 0 1 1 17.600 42.600Z'];
export const Wordmark = ({ width = 60 }: { width?: number }) => (
  <Svg width={width} height={(width * 145) / 384} viewBox="0 0 384 145" accessibilityLabel="246">{MARK.map((d, i) => <G key={i} transform={`translate(${i * 132} 0)`}><Path d={d} fill="#fff" /></G>)}<Circle cx={324} cy={85.5} r={18} fill={C.red} /></Svg>
);
