import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Share as ShareIcon } from '../ui/Icon';
import { Press } from '../ui/kit';
import { soft } from '../ui/motion';
import { Pic } from '../ui/Pic';
import { T } from '../ui/T';
import { C, R, START } from '../ui/theme';
import { ago, type NewsItem } from './news';

const LIKED = 'news-liked-1';
const Thumb = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><Path d="M7 10v10H3V10zM7 10l4-7c1.700 0 2.600 1.200 2.300 2.700L12.700 9H19c1.300 0 2.200 1.200 1.900 2.400l-1.700 7c-.2.900-1 1.600-2 1.600H7" /></Svg>
);

/** The articles I liked, kept on the phone. */
export function useLiked(): [Set<string>, (url: string) => void] {
  const [liked, setLiked] = useState<string[]>([]);
  useEffect(() => { void AsyncStorage.getItem(LIKED).then((t) => { if (t) setLiked(JSON.parse(t) as string[]); }).catch(() => {}); }, []);
  const flip = useCallback((url: string) => setLiked((l) => {
    const next = l.includes(url) ? l.filter((u) => u !== url) : [...l, url].slice(-300);
    void AsyncStorage.setItem(LIKED, JSON.stringify(next)).catch(() => {});
    return next;
  }), []);
  return [useMemo(() => new Set(liked), [liked]), flip];
}

const open = (n: NewsItem) => router.push({ pathname: '/web', params: { url: n.url, label: n.source } });
const share = (n: NewsItem) => { void Share.share({ message: `${n.title}\n${n.url}` }).catch(() => {}); };

/** One article: picture, title, when and where, like and share. */
export const Article = memo(function Article({ n, on, onLike, now }: { n: NewsItem; on: boolean; onLike: (u: string) => void; now: number }) {
  return (
    <View style={s.card}>
      <Press onPress={() => open(n)} label={`${n.title}, ${ago(n.at, now)}, ${n.source}`}>
        <View style={s.pic}>
          {/* rtl-ok: focus point of a photo */}
          <Pic url={n.image} style={StyleSheet.absoluteFill} fit="cover" focus={{ left: '50%', top: '25%' }} fade={150} />
          <LinearGradient colors={[`${C.card}00`, C.card]} style={s.fade} pointerEvents="none" />
        </View>
        <T size={15.5} w={500} lh={20} style={s.title}>{n.title}</T>
        <T size={11} color={C.dim} style={s.meta}>{`${ago(n.at, now)} • ${n.source}`}</T>
      </Press>
      <View style={s.foot}>
        <Press onPress={() => onLike(n.url)} label="אהבתי" selected={on} slop={6} style={s.btn}>
          <Animated.View style={[s.like, { backgroundColor: on ? C.blue : `${C.blue}00` }, soft(['backgroundColor'])]}><Thumb size={16} /></Animated.View>
        </Press>
        <Press onPress={() => share(n)} label="שיתוף" slop={6} style={[s.btn, { gap: 9 }]}>
          <ShareIcon size={18} sw={1.9} /><T size={12}>שתף</T>
        </Press>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, marginHorizontal: 8, marginBottom: 16, overflow: 'hidden' },
  pic: { aspectRatio: 16 / 8.2, backgroundColor: C.inset, overflow: 'hidden' },
  fade: { position: 'absolute', start: 0, end: 0, bottom: 0, height: '50%' },
  title: { paddingHorizontal: 10, marginTop: -16, textAlign: START },
  meta: { paddingHorizontal: 10, paddingTop: 7, textAlign: START },
  foot: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, paddingTop: 4, paddingBottom: 6 },
  btn: { minHeight: 34, minWidth: 44, flexDirection: 'row', alignItems: 'center' },
  like: { width: 34, height: 25, borderRadius: 13, borderWidth: 1.5, borderColor: C.blue, alignItems: 'center', justifyContent: 'center' },
});
