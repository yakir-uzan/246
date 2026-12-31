import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './kit';
import { User, Wordmark } from './Icon';
import { Fold } from './motion';
import { C } from './theme';

/** The head of the main tabs: actions, the wordmark, settings; children is the row under it.
 *  away: only the row under it stays, the list needs the room. */
export function TopBar({ actions, away = false, children }: { actions?: ReactNode; away?: boolean; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: C.card, paddingTop: top }}>
      <Fold open={!away}><View style={s.bar}>
        <View style={s.actions}>{actions}</View>
        <Wordmark width={48} />
        <IconButton label="הגדרות" onPress={() => router.push('/settings')}><User size={25} color={C.blue} sw={1.9} /></IconButton>
      </View></Fold>
      {children}
    </View>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', height: 56, paddingEnd: 8, gap: 4 },
  actions: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: -4 },
});
