import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** A page with a head that scrolls away, a bar that stays, and tabs. Changing the tab keeps the head's place but starts the tab from its top.
 *  roof: the colour behind the phone's clock. */
export function TabScroll({ tab, head, bar, children, roof = '#000000' }: { tab: string; head: ReactNode; bar: ReactNode; children: ReactNode; roof?: string }) {
  const { top, bottom } = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null), y = useRef(0), headH = useRef(0), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (y.current > headH.current) ref.current?.scrollTo({ y: headH.current, animated: false });
  }, [tab]);
  return (
    <View style={{ flex: 1, backgroundColor: '#000000' }}>
      <View style={{ height: top, backgroundColor: roof }} />
      <ScrollView ref={ref} stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; }} contentContainerStyle={{ paddingBottom: bottom + 20 }}>
        <View onLayout={(e) => { headH.current = e.nativeEvent.layout.height; }}>{head}</View>
        <View>{bar}</View>
        <View style={{ minHeight: 600 }}>{children}</View>
      </ScrollView>
    </View>
  );
}
