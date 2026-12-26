import { Text, type TextProps, type TextStyle } from 'react-native';
import { C, START } from './theme';

const FAMILY = { 400: 'App-Regular', 500: 'App-Medium', 600: 'App-SemiBold', 700: 'App-Bold' } as const;
type Props = TextProps & { size?: number; w?: keyof typeof FAMILY; color?: string; center?: boolean; lh?: number };

/** The only text component. Font scaling is capped so rows and the pitch never break. */
export function T({ size = 12, w = 400, color = C.text, center, lh, style, ...rest }: Props) {
  const base: TextStyle = { fontFamily: FAMILY[w], fontSize: size, color, lineHeight: lh ?? Math.round(size * 1.28), includeFontPadding: false, textAlign: center ? 'center' : START };
  return <Text maxFontSizeMultiplier={1.25} {...rest} style={[base, style]} />;
}
