import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { News, Scores, StarFull, StarLine, Tv } from '../../src/ui/Icon';
import { C } from '../../src/ui/theme';

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, sceneStyle: { backgroundColor: C.bg }, tabBarActiveTintColor: C.text, tabBarInactiveTintColor: C.dim, tabBarHideOnKeyboard: true,
      tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, height: 62 + bottom, paddingBottom: bottom, paddingTop: 4 },
      tabBarLabelStyle: { fontFamily: 'GS-Medium', fontSize: 11.5 },
    }}>
      <Tabs.Screen name="index" options={{ title: 'תוצאות', tabBarIcon: ({ color }) => <Scores color={String(color)} /> }} />
      <Tabs.Screen name="channels" options={{ title: 'ערוצים', tabBarIcon: ({ color }) => <Tv color={String(color)} sw={1.9} /> }} />
      <Tabs.Screen name="news" options={{ title: 'חדשות', tabBarIcon: ({ color }) => <News color={String(color)} sw={1.9} /> }} />
      <Tabs.Screen name="picks" options={{ title: 'הבחירות שלי', tabBarIcon: ({ color, focused }) => (focused ? <StarFull color={String(color)} /> : <StarLine color={String(color)} sw={1.9} />) }} />
    </Tabs>
  );
}
