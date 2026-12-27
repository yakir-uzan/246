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
    if is_match:
        verified+=1
        # Play only a clearly official source identified in the actual app UI.
        target=next((n for n in page if n.attrib.get("clickable")=="true" and n.attrib.get("content-desc")=="שידור רשמי"),None)
        if target is not None:
            official+=1
            tap(target); time.sleep(15)
            print("OFFICIAL_PLAYER_UI",json.dumps(texts(nodes())[:35],ensure_ascii=False),flush=True)
            # A control or status is not proof that a video rendered.
    ns=back_home()
    if len(seen)>=8: break
print("AUDIT_SUMMARY",json.dumps({"clicked":len(seen),"verifiedMatchScreens":verified,"officialPlayerOpened":official}),flush=True)
if verified==0: raise SystemExit("No match screen could be verified")
