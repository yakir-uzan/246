"""Run from app/ in an ephemeral Actions checkout only."""
import json, os, re
from pathlib import Path
sha = os.environ['GITHUB_SHA']
assert re.fullmatch('[0-9a-f]{40}', sha)
def replace(file, old, new):
    p=Path(file)
    text=p.read_text()
    assert text.count(old)==1, (file,old)
    p.write_text(text.replace(old,new))

Path('app.config.js').rename('app.config.js.qa-disabled')
j=json.loads(Path('app.json').read_text())
app=j['expo']
app['updates']={'enabled':False,'checkAutomatically':'NEVER'}
app['android']['package']='com.uystudio.app246.qa'
app['plugins']=[p for p in app['plugins'] if p!='@react-native-google-signin/google-signin']
Path('app.json').write_text(json.dumps(j,indent=2))
for name in ('startAutoUpdate','startAlerts','startAccount','startFill'):
    replace('app/_layout.tsx',f'  useEffect(() => {name}(), []);','')
replace('app/_layout.tsx','enforceRtl();',"""enforceRtl();
// Fixture media uses native ExoPlayer. No external JS discovery or API calls.
globalThis.fetch = async () => { throw new Error('Offline QA'); };""")
replace('app/_layout.tsx','if (restarted && (ready || failed))','if (ready || failed)')
replace('app/_layout.tsx','{restarted ? null : <Opening />}','')
Path('app/(tabs)/_layout.tsx').write_text("export { Slot as default } from 'expo-router';\n")
Path('app/(tabs)/index.tsx').write_text("""import {router} from 'expo-router';
import {Text,Pressable,View} from 'react-native';
export default function Cases(){
  return <View style={{flex:1,justifyContent:'center'}}>
    {['stable','audio','empty'].map((name,i)=><Pressable key={name} accessibilityRole="button"
      accessibilityLabel={'QA '+name+' SHA'} onPress={()=>router.push({pathname:'/match/[id]',params:{id:String(99001+i)}})}>
      <Text style={{padding:22,color:'white'}}>{name}</Text>
    </Pressable>)}
  </View>;
}
""".replace(' SHA', ' '+sha[:12]))
replace('src/api/asks.ts','get: () => api.game(id)', '''get: async () => ({id,sportId:1,competitionId:7,competitionDisplayName:"QA "+id,startTime:new Date().toISOString(),statusGroup:3,statusText:"LIVE",homeCompetitor:{id:11,name:"Home",score:1},awayCompetitor:{id:22,name:"Away",score:0}})''')
replace('src/api/asks.ts','get: () => filmOf(g)','get: async () => null')
replace('src/streaming/useBroadcast.ts','export function useBroadcastCandidates(game: Game) {',"""export function useBroadcastCandidates(game: Game): ReturnType<typeof realCandidates> {
  return {choices:[],busy:false,data:undefined,failed:false,refresh:()=>{}};
}
function realCandidates(game: Game) {""")
p=Path('src/playback/useServerPlan.ts')
p.write_text(p.read_text().split('): ServerPlan | undefined {')[0]+'''): ServerPlan | undefined {
  return {plan:NONE,reach:'on',ms:0,at:0};
}
''')
p=Path('src/playback/useSources.ts')
p.write_text(p.read_text().split('  const [got,')[0]+"""  return useMemo<Plan>(() => {
    const info: Plan['info'] = [];
    if (!content || content.id === '99003') return {info,sources:[],empty:'no-source'};
    const source = (name:string) => ({
      kind:'stream' as const,provider:name,content,live:true,format:'hls' as const,
      url:'http://127.0.0.1:8765/'+name+'.m3u8',
    });
    return {info,sources:[source(content.id==='99002'?'audio':'live'),source('backup')]};
  },[content?.id]);
}
""")
replace(p,'useEffect, useState','useMemo')
