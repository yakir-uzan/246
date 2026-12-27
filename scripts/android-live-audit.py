import datetime, json, os, subprocess, sys, time, urllib.parse, urllib.request, xml.etree.ElementTree as ET
from zoneinfo import ZoneInfo

def adb(*args):
    return subprocess.run(["adb", *args], check=True, capture_output=True, text=True, timeout=20).stdout

def screen():
    adb("shell", "uiautomator", "dump", "/sdcard/qa.xml")
    xml = adb("shell", "cat", "/sdcard/qa.xml")
    return [s for n in ET.fromstring(xml).iter("node") for s in (n.attrib.get("text"),n.attrib.get("content-desc")) if s]

def snap():
    for i in range(3):
        try: return screen()
        except Exception:
            time.sleep(3)
    return []

if "--home" in sys.argv:
    t=snap()
    print("HOME:",json.dumps(t[:55],ensure_ascii=False))
    print("FOREGROUND:",adb("shell","dumpsys","activity","activities").split("mResumedActivity")[-1].splitlines()[0][:250])
    if any("notifications?" in x or "Don’t allow" in x for x in t): raise SystemExit("Permission dialog still blocks app")
    if not any(x in t for x in ("כל התוצאות","התוצאות שלי","לייב","הכל","משחקים")): raise SystemExit("Home screen not confirmed")

date = datetime.datetime.now(ZoneInfo("Asia/Jerusalem")).strftime("%d/%m/%Y")
query = urllib.parse.urlencode({"appTypeId":5,"langId":2,"timezoneName":"Asia/Jerusalem","userCountryId":6,"startDate":date,"endDate":date,"showOdds":"false"})
with urllib.request.urlopen("https://webws.365scores.com/web/games/allscores/?"+query,timeout=20) as r:
    games = [g for g in json.load(r).get("games",[]) if g.get("statusGroup")==3]
games.sort(key=lambda g:(g["id"]!=4741940,g["id"]))
shard=int(os.getenv("SHARD","0"))
print("LIVE_COUNT",len(games),"SHARD",shard,flush=True)
for g in games[:8]:
    a=g.get("homeCompetitor",{}).get("name","")
    b=g.get("awayCompetitor",{}).get("name","")
    print("MATCH",g["id"],a,b,flush=True)
    adb("shell","am","start","-a","android.intent.action.VIEW","-d",f"app246://match/{g['id']}","com.uystudio.app246")
    time.sleep(17)
    t=snap()
    relevant=[s for s in t if any(w in s for w in ("שידור","מקור","נגן","מתחברים","בדיקה","צפייה","לייב","שגיאה"))]
    print("SCREEN",json.dumps(relevant[:22],ensure_ascii=False),flush=True)
    matched=[s for s in t if s in (a,b)]
    print("MATCH_TEXT",json.dumps(matched,ensure_ascii=False),flush=True)
    if len(set(matched)) < 2: print("UNVERIFIED_MATCH_SCREEN",g["id"],flush=True)
    else: print("VERIFIED_MATCH_SCREEN",g["id"],flush=True)
    print("PLAYER_ACTIVITY",json.dumps([s for s in t if any(w in s for w in ("עצירה","הגדלה","מסך מלא","השהה","נגן","הפעלה"))][:12],ensure_ascii=False),flush=True)
    # A live label alone is not evidence of playback. No accounts, paywalls,
    # third-party stream URLs, audio, or copyrighted footage are collected.
    if "שידור רשמי" in t:
        print("OFFICIAL_PLAY_CONTROL_PRESENT",g["id"],flush=True)
    adb("shell","input","keyevent","4")
print("AUDIT_END",flush=True)
