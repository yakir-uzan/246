import json, re, subprocess, sys, time, xml.etree.ElementTree as ET

PACKAGE = "com.uystudio.app246"

def adb(*args):
    return subprocess.run(["adb", *args], check=True, capture_output=True, text=True, timeout=25).stdout

def nodes():
    for _ in range(3):
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/qa.xml")
            return list(ET.fromstring(adb("shell", "cat", "/sdcard/qa.xml")).iter("node"))
        except (subprocess.SubprocessError, ET.ParseError):
            time.sleep(2)
    return []

def texts(ns):
    return [s for n in ns for s in (n.attrib.get("text"),n.attrib.get("content-desc")) if s]

def home(ns):
    return "כל התוצאות" in texts(ns) and "התוצאות שלי" in texts(ns)

def rows(ns):
    result=[]
    for n in ns:
        d=n.attrib.get("content-desc","")
        if " נגד " in d and n.attrib.get("package")==PACKAGE:
            result.append((d,n))
    return result

def tap(n):
    m=re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]",n.attrib["bounds"])
    if not m: raise RuntimeError("Invalid bounds")
    x,y,X,Y=map(int,m.groups())
    if X<=x or Y<=y: raise RuntimeError("Invisible target")
    adb("shell","input","tap",str((x+X)//2),str((y+Y)//2))

def back_home():
    ns=nodes()
    if home(ns): return ns
    adb("shell","input","keyevent","4")
    time.sleep(2)
    ns=nodes()
    if not home(ns):
        adb("shell","am","force-stop",PACKAGE)
        adb("shell","monkey","-p",PACKAGE,"-c","android.intent.category.LAUNCHER","1")
        time.sleep(5)
        ns=nodes()
    if not home(ns): raise RuntimeError("Could not return to actual live list")
    return ns

ns=nodes()
if not home(ns): raise SystemExit("Home screen not confirmed: "+json.dumps(texts(ns)[:25],ensure_ascii=False))
print("HOME",json.dumps(texts(ns)[:45],ensure_ascii=False),flush=True)
if "--home" in sys.argv: raise SystemExit(0)

seen=set()
verified=official=0
reports=[]
# Work from visible rows, not a guessed deep link or an independent fixture list.
for _ in range(18):
    visible=rows(ns)
    untested=[(d,n) for d,n in visible if d.split(",")[0] not in seen]
    if not untested:
        size=adb("shell","wm","size")
        m=re.search(r"(\d+)x(\d+)",size)
        if not m: break
        w,h=map(int,m.groups())
        adb("shell","input","swipe",str(w//2),str(int(h*.78)),str(w//2),str(int(h*.35)),"350")
        time.sleep(1)
        ns=nodes()
        if not home(ns): raise RuntimeError("Live list lost while scrolling")
        continue
    d,n=untested[0]; key=d.split(",")[0]; seen.add(key)
    print("CLICK_MATCH",key,flush=True)
    tap(n); time.sleep(12)
    page=nodes(); t=texts(page)
    is_match=(not home(page)) and "פרטים" in t and ("מפגשים" in t or "סטטיסטיקה" in t)
    print("MATCH_SCREEN",key, "VERIFIED" if is_match else "UNVERIFIED",json.dumps(t[:60],ensure_ascii=False),flush=True)
    if not is_match and home(page):
        retry=next((node for desc,node in rows(page) if desc.split(",")[0]==key),None)
        if retry is not None:
            tap(retry);time.sleep(5);page=nodes();t=texts(page)
            is_match=not home(page) and "פרטים" in t and ("מפגשים" in t or "סטטיסטיקה" in t)
            print("MATCH_RETRY",key,"VERIFIED" if is_match else "UNVERIFIED",flush=True)
    if is_match:
        verified+=1
        # Play only a clearly official source identified in the actual app UI.
        target=next((n for n in page if n.attrib.get("clickable")=="true" and n.attrib.get("content-desc")=="שידור רשמי"),None)
        if target is not None:
            official+=1
            tap(target)
            # Observe the actual embedded official player over time, not a
            # channel name, and do not download or record its media.
            states=[]
            uid_match=re.search(r"userId=(\d+)",adb("shell","dumpsys","package",PACKAGE))
            uid=uid_match.group(1) if uid_match else None
            for delay in (5,8,15,15):
                time.sleep(delay)
                screen=nodes(); labels=texts(screen)
                in_match=not home(screen) and "פרטים" in labels and ("סטטיסטיקה" in labels or "מפגשים" in labels)
                switched=any("מקור חלופי" in x or "מתחברים מחדש" in x for x in labels)
                controls=[x for x in labels if x in ("השהיה","ניגון","הגדלה למסך מלא","סגירת השידור","עצירת החיבור")]
                audio=adb("shell","dumpsys","audio")
                audio_active=bool(uid and any(re.search(r"(?:u/pid|uid)[:= ]+"+uid+r"\b",line,re.I) and re.search(r"state[:= ]+started",line,re.I) for line in audio.splitlines()))
                states.append({"inlineMatch":in_match,"switching":switched,"controls":controls,"audioTrackReportedActive":audio_active})
                print("OFFICIAL_PLAYER_UI",key,json.dumps(states[-1],ensure_ascii=False),flush=True)
            reports.append({"match":key,"observations":states})
    ns=back_home()
    if len(seen)>=12 or official>=1: break
print("AUDIT_SUMMARY",json.dumps({"clicked":len(seen),"verifiedMatchScreens":verified,"officialPlayerOpened":official,"observations":reports}),flush=True)
if verified==0: raise SystemExit("No match screen could be verified")
