import { Text, type TextProps, type TextStyle } from 'react-native';
import { C, START } from './theme';

const FAMILY = { 400: 'GS-Regular', 500: 'GS-Medium', 600: 'GS-SemiBold', 700: 'GS-Bold' } as const;
type Props = TextProps & { size?: number; w?: keyof typeof FAMILY; color?: string; center?: boolean; lh?: number };

/** The only text component. Font scaling is capped so rows and the pitch never break. */
export function T({ size = 14, w = 400, color = C.text, center, lh, style, ...rest }: Props) {
  const base: TextStyle = { fontFamily: FAMILY[w], fontSize: size, color, lineHeight: lh ?? Math.round(size * 1.28), includeFontPadding: false, textAlign: center ? 'center' : START };
  return <Text maxFontSizeMultiplier={1.25} {...rest} style={[base, style]} />;
}
