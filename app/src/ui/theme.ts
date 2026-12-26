import { Platform } from 'react-native';

/** One dark palette for the whole app (approved sketch, 26.12.2026). */
export const C = {
  bg: '#000000', card: '#151e22', line: '#000000', text: '#ffffff', dim: '#9da0a2', blue: '#2194ff', red: '#ff495c',
  green: '#5bb849', yellow: '#ffb800', orange: '#ff7a1a', inset: '#232f35', press: '#1d282d', mark: '#22313a', in: '#6fd35c', out: '#ff6b7a',
} as const;
export const R = { card: 12, pill: 16 } as const;

/** Start / end of a Hebrew line. React Native flips left and right by the layout direction; the web build does not. */
export const START = (Platform.OS === 'web' ? 'right' : 'left') as 'left';
export const END = (Platform.OS === 'web' ? 'left' : 'right') as 'right';
/** The same for a text field, whose alignment Android does not flip. */
export const INPUT_START = Platform.OS === 'ios' ? 'left' : 'right';
/** An island whose x axis is physical (pitch, shot map, video): declared here and nowhere else. */
// rtl-ok: pitch, shot map and video have a physical x axis
export const LTR = Platform.OS === 'web' ? {} : ({ direction: 'ltr' } as const);
/** Keeps a number, a score or a minute in left-to-right order inside Hebrew text. */
export const ltr = (s: string | number) => `⁦${s}⁩`;
