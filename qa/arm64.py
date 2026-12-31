"""Run only after prepare.py in a disposable app checkout. Never modify the player."""
from pathlib import Path
import json
p=Path('app.json')
j=json.loads(p.read_text())
app=j['expo']
assert app['android']['package']=='com.uystudio.app246.qa' and app['updates']['enabled'] is False
app.update(name='246 QA',scheme='app246armqa',extra={'supportsRTL':True,'forcesRTL':True})
app['android']['package']='com.uystudio.app246.armqa'
app['android']['permissions']=[]
app['plugins']=[v for v in app['plugins'] if (v if isinstance(v,str) else v[0]) not in ('expo-share-intent','react-native-android-widget')]
p.write_text(json.dumps(j,indent=2))
p=Path('src/playback/useSources.ts')
s=p.read_text()
assert s.count('http://127.0.0.1:8765/')==1
p.write_text(s.replace('http://127.0.0.1:8765/', 'asset:///qa246/'))
p=Path('app/(tabs)/index.tsx')
s=p.read_text()
assert s.count("['stable','audio','empty']")==1
s=s.replace("['stable','audio','empty']","['stable','audio','empty','reference']")
s=s.replace('()=>router.push({','()=>i===3 ? router.push("/reference") : router.push({')
s=s.replace('{name}</Text>',"""{['משחק • תמונה וקול','שמע בלבד • מעבר לגיבוי','משחק בלי מקור','ביקורת • Expo ישיר'][i]}</Text>""")
assert 'router.push("/reference")' in s
p.write_text(s)
Path('app/reference.tsx').write_text("""import {useVideoPlayer,VideoView} from 'expo-video';
import {useEvent} from 'expo';
import {Pressable,View,Text} from 'react-native';
export default function Reference(){
  const player=useVideoPlayer({uri:'asset:///qa246/live.m3u8',contentType:'hls'},p=>{p.timeUpdateEventInterval=1;p.play()});
  const {isPlaying}=useEvent(player,'playingChange',{isPlaying:player.playing});
  const {status,error}=useEvent(player,'statusChange',{status:player.status});
  const time=useEvent(player,'timeUpdate');
  return <View style={{flex:1,justifyContent:'center'}}>
    <VideoView player={player} style={{width:'100%',aspectRatio:16/9}} contentFit="contain" nativeControls={false} surfaceType="surfaceView" />
    <Text style={{color:'white',textAlign:'center'}}>Expo • {status} • {Math.floor(time?.currentTime??0)}s {error?.message}</Text>
    <Pressable accessibilityRole="button" onPress={()=>player.playing?player.pause():player.play()}>
      <Text style={{color:'white',textAlign:'center',padding:22}}>{isPlaying?'השהיה':'הפעלה'}</Text>
    </Pressable>
  </View>
}
""")
