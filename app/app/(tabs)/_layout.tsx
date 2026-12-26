import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { News, Scores, StarFull, StarLine, Tv } from '../../src/ui/Icon';
import { T } from '../../src/ui/T';
import { C } from '../../src/ui/theme';

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, sceneStyle: { backgroundColor: C.bg }, tabBarActiveTintColor: C.text, tabBarInactiveTintColor: C.dim, tabBarHideOnKeyboard: true,
      tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, height: 56 + bottom, paddingBottom: bottom, paddingTop: 4 },
      tabBarLabel: ({ focused, children }) => <T size={10} lh={14} w={focused ? 700 : 400} color={focused ? C.text : C.dim}>{children}</T>,
    }}>
      <Tabs.Screen name="index" options={{ title: 'תוצאות', tabBarIcon: ({ color }) => <Scores color={String(color)} /> }} />
      <Tabs.Screen name="channels" options={{ title: 'ערוצים', tabBarIcon: ({ color }) => <Tv color={String(color)} sw={1.9} /> }} />
      <Tabs.Screen name="news" options={{ title: 'חדשות', tabBarIcon: ({ color }) => <News color={String(color)} sw={1.9} /> }} />
      <Tabs.Screen name="picks" options={{ title: 'הבחירות שלי', tabBarIcon: ({ color, focused }) => (focused ? <StarFull color={String(color)} /> : <StarLine color={String(color)} sw={1.9} />) }} />
    </Tabs>
  );
}
