// UY Studio credit row (yakir-studio-credit). It sits at the very bottom of the settings screen and opens in the in-app browser.
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Press } from './kit';
import { T } from './T';

const URL = 'https://www.yakiruzan.com/?s=app246';

export function UYCredit({ color = '#fff' }: { color?: string }) {
  return (
    <Press role="link" label="נבנה על ידי UY Studio" onPress={() => router.push({ pathname: '/web', params: { url: URL, label: 'UY. STUDIO' } })} style={s.row}>
      {/* one paragraph: the Hebrew words and the Latin logo keep their natural order */}
      <T size={10.5} color={color} center style={s.line}>
        נבנה ע״י{' '}
        <T size={10.5} color={color} style={s.sep}>·</T>{' '}
        <T size={12} w={700} color={color} style={s.uy}>UY</T>
        <T size={14} w={700} color="#5B2BE0">.</T>
        <T size={8.5} w={600} color={color} style={s.studio}> STUDIO</T>
      </T>
    </Press>
  );
}

const s = StyleSheet.create({
  row: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingVertical: 12, opacity: 0.7 },
  line: { textAlign: 'center' },
  uy: { fontFamily: 'serif', fontWeight: '900', letterSpacing: -0.5 },
  sep: { opacity: 0.5 },
  studio: { letterSpacing: 2 },
});
