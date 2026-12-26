import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './kit';
import { User, Wordmark } from './Icon';
import { C } from './theme';

/** The head of the three tabs: actions, the wordmark, settings; children is the row under it. */
export function TopBar({ actions, children }: { actions?: ReactNode; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: C.card, paddingTop: top }}>
      <View style={s.bar}>
        <View style={s.actions}>{actions}</View>
        <Wordmark width={62} />
        <IconButton label="הגדרות" onPress={() => router.push('/settings')}><User size={28} color={C.blue} sw={1.9} /></IconButton>
      </View>
      {children}
    </View>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', height: 58, paddingHorizontal: 8, gap: 6 },
  actions: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
