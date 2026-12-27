import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import { Image, type ImageContentPosition } from 'expo-image';
import { isOnline, onNet } from '../lib/net';
import { C } from './theme';

type Props = {
  url?: string; style?: StyleProp<ImageStyle>; fit?: 'contain' | 'cover'; tint?: string; focus?: ImageContentPosition; label?: string;
  /** Milliseconds of fading in, for large photos. */ fade?: number;
  /** A picture of the app itself, shown until this one is here. */ first?: number;
  /** What stands in the place while the picture cannot be had. */ instead?: ReactNode;
};
const AGAIN = [2000, 8000, 30_000, 120_000];

/** Every picture that comes from the network: kept in memory and on the phone, asked for again when it failed, never an empty hole. */
export const Pic = (p: Props) => <One key={p.url ?? ''} {...p} />;
function One({ url, style, fit = 'contain', tint, focus, label, fade = 0, first, instead }: Props) {
  const [tries, setTries] = useState(0), [bad, setBad] = useState(!url);
  useEffect(() => {
    if (!bad || !url) return;
    const next = () => { if (isOnline()) setTries((n) => n + 1); };
    const ms = AGAIN[tries], t = ms ? setTimeout(next, ms) : undefined, off = onNet(next);
    return () => { clearTimeout(t); off(); };
  }, [bad, tries, url]);
  const image = url ? <Image key={tries} source={url} style={bad ? StyleSheet.absoluteFill : style} contentFit={fit} contentPosition={focus} tintColor={tint} cachePolicy="memory-disk" priority="high" placeholder={first} placeholderContentFit={fit} transition={fade} accessibilityLabel={label} onLoad={() => setBad(false)} onError={() => setBad(true)} /> : null;
  if (!bad) return image;
  // A mark that is missing keeps its round place; a photo that is missing leaves the dark behind it.
  return <View style={[style, s.box]}>{instead ?? (first ? <Image source={first} style={StyleSheet.absoluteFill} contentFit={fit} /> : fit === 'contain' ? <View style={s.blank} /> : null)}{image}</View>;
}
const s = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, blank: { width: '72%', height: '72%', borderRadius: 999, backgroundColor: C.inset } });
