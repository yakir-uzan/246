import { useEffect, useReducer, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { T } from '../../ui/T';
import { Close } from '../../ui/Icon';
import { IconButton } from '../../ui/kit';
import { Player } from '../../video/Player';
import { useSizeGuard } from '../../video/size';
import { START, step, unavailable, type Machine } from '../machine';
import { choose, keyOf, type Plan } from '../select';
import type { EngineEvent } from '../types';
import { StreamView } from './StreamView';

const SAY = { 'no-source': 'אין שידור זמין', unauthorized: 'נדרשת התחברות לספק', 'all-failed': 'השידור לא זמין כרגע' } as const;

type Act = { t: 'event'; ev: EngineEvent } | { t: 'reset'; to: Machine };
const reduce = (m: Machine, a: Act) => a.t === 'reset' ? a.to : step(m, a.ev);

/**
 * Plays a plan prepared outside it. It knows no provider: it plays the first licensed source, and moves to the
 * next one only when the running one really failed. Always inside its place in the screen; full screen only
 * when the user asks for it, with the same media session.
 */
export function PlaybackView({ plan, onState, onClose }: { plan: Plan; onState?: (m: Machine) => void; onClose?: () => void }) {
  useSizeGuard();
  const [at, setAt] = useState(0);
  const [m, act] = useReducer(reduce, plan.empty ? unavailable(plan.empty) : START);
  const source = plan.sources[at];
  const current = useRef(source);
  current.current = source;
  const onEvent = (ev: EngineEvent) => { if (current.current === source) act({ t: 'event', ev }); };
  const callback = useRef(onState);
  callback.current = onState;

  useEffect(() => { callback.current?.(m); }, [m]);
  useEffect(() => {
    if (plan.empty) return;
    const next = choose(plan.sources, at, m);
    if (next === null) act({ t: 'reset', to: unavailable('all-failed') });
    else if (next !== at) { setAt(next); act({ t: 'reset', to: START }); }
  }, [m, at, plan]);

  if (m.state.s === 'unavailable' || !source) {
    const why = m.state.s === 'unavailable' ? m.state.why : 'no-source';
    return <View style={s.box}><T center color="#fff">{SAY[why]}</T></View>;
  }
  return (
    <View style={s.box}>
      {source.kind === 'stream'
        ? <StreamView key={keyOf(source)} source={source} state={m.state} onEvent={onEvent} />
        : <Player key={keyOf(source)} liveMatch src={{ youtube: source.id }} onError={() => onEvent({ e: 'error', error: 'embed', fatal: true })} />}
      {onClose ? <View style={{ position: 'absolute', top: 8, end: 8 }}><IconButton label="סגירת השידור" onPress={onClose}><Close size={22} /></IconButton></View> : null}
    </View>
  );
}
const s = StyleSheet.create({ box: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#000', justifyContent: 'center' } });
