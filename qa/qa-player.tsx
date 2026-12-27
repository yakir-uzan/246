import { useState } from 'react';
import { View, Text, Pressable, useWindowDimensions } from 'react-native';
import { Player } from '../src/video/Player';
import { useSize, setSize } from '../src/video/size';
import { watch, advance, type Viewing } from '../src/streaming/session';
const source = {url:'http://10.0.2.2:8765/live.m3u8', name:'QA original media',hls:true};
const alternate = {url:'http://10.0.2.2:8765/alternate.m3u8', name:'QA alternate',hls:true};
export default function QAPlayer() {
  const size=useSize(), win=useWindowDimensions();
  const [session, setSession]=useState<Viewing|null>(null);
  const [failures,setFailures]=useState(0);
  const stop=()=>{setSession(null);setSize('in');};
  return <View style={{flex:1,backgroundColor:'#000',paddingTop:size==='in'?48:0}}>
    {size==='in' && <Text style={{color:'white',fontSize:23,height:48}}>QA MATCH INLINE {failures}</Text>}
    <View style={{width:'100%',height:size==='full'?win.height:win.width*9/16,backgroundColor:'#000'}}>
      {session ? <Player key={session.source.url} src={{live:session.source,close:stop}} onError={(permanent)=>{
        setFailures(n=>n+1); setSession(s=>s?advance(s,[source,alternate],permanent):null);
      }}/> : <Pressable accessibilityLabel="QA PLAY" onPress={()=>setSession(watch(source))} style={{flex:1,justifyContent:'center',alignItems:'center'}}><Text style={{color:'white'}}>QA PLAY</Text></Pressable>}
    </View>
    {size==='in' && <Text style={{color:'white',fontSize:18}}>QA MATCH DETAILS {session?.source.name ?? 'stopped'} failures={failures}</Text>}
  </View>;
}
