import { useState } from 'react';
import { View, Text, Pressable, useWindowDimensions } from 'react-native';
import { PlaybackView } from '../src/playback/engine/PlaybackView';
import type { Plan } from '../src/playback/select';
import { useSize, setSize } from '../src/video/size';
const content = {kind:'game' as const,id:'qa-original'};
const plan:Plan = {info:[],sources:[
  {kind:'stream', provider:'QA original media',content,url:'http://10.0.2.2:8765/live.m3u8',format:'hls',live:true},
  {kind:'stream', provider:'QA alternate',content,url:'http://10.0.2.2:8765/alternate.m3u8',format:'hls',live:true},
]};
export default function QAPlayer() {
  const size=useSize(), win=useWindowDimensions();
  const [active,setActive]=useState(false), [failures,setFailures]=useState(0);
  const stop=()=>{setActive(false);setSize('in');};
  return <View style={{flex:1,backgroundColor:'#000',paddingTop:size==='in'?48:0}}>
    {size==='in' && <Text style={{color:'white',fontSize:23,height:48}}>QA MATCH INLINE {failures}</Text>}
    <View style={{width:'100%',height:size==='full'?win.height:win.width*9/16,backgroundColor:'#000'}}>
      {active ? <PlaybackView plan={plan} onClose={stop} onState={m=>{if(m.state.s==='failed')setFailures(n=>n+1);}}/>
       : <Pressable accessibilityLabel="QA PLAY" onPress={()=>setActive(true)} style={{flex:1,justifyContent:'center',alignItems:'center'}}><Text style={{color:'white'}}>QA PLAY</Text></Pressable>}
    </View>
    {size==='in' && <Text style={{color:'white',fontSize:18}}>QA MATCH DETAILS {active ? 'QA original media' : 'stopped'} failures={failures}</Text>}
  </View>;
}
