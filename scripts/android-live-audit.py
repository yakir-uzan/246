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


def capture(name):
    with open(name,'wb') as f:
        subprocess.run(['adb','exec-out','screencap','-p'],stdout=f,check=True,timeout=15)

def derby(page):
    t=texts(page); joined=' '.join(t)
    return 'הפועל תל אביב' in joined and 'מכבי תל אביב' in joined and 'גביע המדינה' in joined and not home(page) and ('פרטים' in t or 'סטטיסטיקה' in t)

# Match ID independently verified from the app's public fixture metadata, not guessed.
print(adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','app246://match/4886926','-p',PACKAGE),flush=True)
for attempt in range(10):
    time.sleep(3)
    page=nodes()
    if derby(page): break
else:
    page=back_home()
    for i in range(22):
        target=next((n for d,n in rows(page) if 'הפועל תל אביב' in d and 'מכבי תל אביב' in d),None)
        if target is not None:
            tap(target);time.sleep(5);page=nodes()
            if derby(page):break
            page=back_home()
        m=re.search(r'(\d+)x(\d+)',adb('shell','wm','size'))
        if not m:break
        w,h=map(int,m.groups())
        adb('shell','input','swipe',str(w//2),str(int(h*.77)),str(w//2),str(int(h*.32)),'350')
        page=nodes()
    if not derby(page):
        capture('derby-qa.png')
        raise SystemExit('Derby screen not verified: '+json.dumps(texts(page)[:60],ensure_ascii=False))
print('DERBY_SCREEN_VERIFIED',json.dumps(texts(page)[:70],ensure_ascii=False),flush=True)
for attempt in range(8):
    time.sleep(6)
    page=nodes();t=texts(page)
    if any('התאמות בלוחות' in x for x in t) and not any('מחפשים את השידור' in x for x in t):break
labels=[x for x in t if any(k in x for k in ('התאמות בלוחות','שידור','נגן מוטמע','מקורות','משדר רשמי'))]
buttons=[n.attrib.get('content-desc') for n in page if n.attrib.get('clickable')=='true' and n.attrib.get('content-desc') in ('שידור רשמי','שידור חי')]
print('DERBY_RESULT',json.dumps({'gameId':4886926,'verifiedMatch':True,'labels':labels,'inlineCandidateButtons':buttons,'playbackTested':False},ensure_ascii=False),flush=True)
capture('derby-qa.png')
modal=next((n for n in page if n.attrib.get('content-desc')=='בדיקת לוחות חיצוניים' and n.attrib.get('clickable')=='true'),None)
if modal is not None:
    tap(modal);time.sleep(2);t=texts(nodes())
    print('DERBY_DIRECTORY_STATUS',json.dumps(t[:90],ensure_ascii=False),flush=True)
    capture('derby-qa-sources.png')
