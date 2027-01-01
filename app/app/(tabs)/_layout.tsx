import { Tabs } from 'expo-router';
import { BottomTabBar, type BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useNavigationState } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { News, Scores, StarFull, StarLine, Tv } from '../../src/ui/Icon';
import { MS, soft } from '../../src/ui/motion';
import { navShown } from '../../src/ui/roof';
import { T } from '../../src/ui/T';
import { C } from '../../src/ui/theme';

/** A tab comes in softly over the black, and is dark again once it is left. Going deeper into a page leaves it as it is. */
function Arrive({ id, children }: { id: string; children: ReactNode }) {
  const on = useNavigationState((s) => s.routes[s.index]?.key === id);
  return <Animated.View style={[a.fill, { opacity: on ? 1 : 0 }, soft(['opacity'], on ? MS.swap : 0)]}>{children}</Animated.View>;
}
/** The bar at the bottom steps aside while a list goes down; the phone's own strip under it stays. */
function Nav(p: BottomTabBarProps) {
  const { bottom } = p.insets;
  const tall = useAnimatedStyle(() => ({ height: bottom + BAR * navShown.value })), seen = useAnimatedStyle(() => ({ opacity: navShown.value }));
  return <Animated.View style={[a.nav, tall]}><Animated.View style={seen}><BottomTabBar {...p} /></Animated.View></Animated.View>;
}
const BAR = 56;
const a = StyleSheet.create({ fill: { flex: 1 }, nav: { overflow: 'hidden', backgroundColor: C.card } });

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs tabBar={(p) => <Nav {...p} />} screenLayout={({ route, children }) => <Arrive id={route.key}>{children}</Arrive>} screenOptions={{
      headerShown: false, sceneStyle: { backgroundColor: C.bg }, tabBarActiveTintColor: C.text, tabBarInactiveTintColor: C.dim, tabBarHideOnKeyboard: true,
      tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, height: BAR + bottom, paddingBottom: bottom, paddingTop: 4 },
      tabBarLabel: ({ focused, children }) => <T size={10} lh={14} w={focused ? 700 : 400} color={focused ? C.text : C.dim}>{children}</T>,
    }}>
      <Tabs.Screen name="index" options={{ title: 'תוצאות', tabBarIcon: ({ color }) => <Scores color={String(color)} /> }} />
      <Tabs.Screen name="channels" options={{ title: 'ערוצים', tabBarIcon: ({ color }) => <Tv color={String(color)} sw={1.9} /> }} />
      <Tabs.Screen name="news" options={{ title: 'חדשות', tabBarIcon: ({ color }) => <News color={String(color)} sw={1.9} /> }} />
      <Tabs.Screen name="picks" options={{ title: 'הבחירות שלי', tabBarIcon: ({ color, focused }) => (focused ? <StarFull color={String(color)} /> : <StarLine color={String(color)} sw={1.9} />) }} />
    </Tabs>
  );
}
