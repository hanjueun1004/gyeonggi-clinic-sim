import pandas as pd, numpy as np, re, json
BASE='/workspace/clinic-sim-gyeonggi'
df=pd.read_pickle(f'{BASE}/v3/classified.pkl').reset_index(drop=True)
txt=open(f'{BASE}/web/src/engine.ts').read()
SITES={m[0]:(float(m[1]),float(m[2])) for m in re.findall(r'id: "(\w+)",[\s\S]*?lat: ([\d.]+),\s*lng: ([\d.]+)',txt)}
ORDER=['samsong','suji','dongtan','gwanggyo','misa','pangyo','dangye','jijeong','bangok','usan','dangu','musil']
def hav(a,b,c,d):
    R=6371000.0;p1=np.radians(a);p2=np.radians(c)
    return 2*R*np.arcsin(np.sqrt(np.sin((p2-p1)/2)**2+np.cos(p1)*np.cos(p2)*np.sin(np.radians(d-b)/2)**2))
# v3와 동일한 병원급 중복 제거
keep=np.ones(len(df),bool); hm=df['업태구분명'].isin(['병원','종합병원','한방병원']).values
for i in range(len(df)):
    if not keep[i] or not hm[i]: continue
    for j in range(i+1,len(df)):
        if keep[j] and hm[j] and df.at[i,'사업장명']==df.at[j,'사업장명'] and df.at[i,'st']==df.at[j,'st']:
            if hav(df.at[i,'lat'],df.at[i,'lng'],df.at[j,'lat'],df.at[j,'lng'])<1000:
                if df.at[j,'coordSrc']=='original' and df.at[i,'coordSrc']!='original': keep[i]=False; break
                keep[j]=False
df=df[keep].reset_index(drop=True)
def bkey(a):
    a=str(a); head=a.split(',')[0]
    head=re.sub(r'\s*\([^)]*\)?\s*$','',head)
    head=re.sub(r'(\d)-0$','\\1',head.strip())
    return re.sub(r'\s+',' ',head).strip()
df['bkey']=df['도로명전체주소'].map(bkey)
UNIT=r'(지하|B\d|\d+\s*\(?일부\)?\s*층|\d+층|\d[\d\s,~.\-]*호|층|일부)'
def bname(addrs, jibuns):
    cands={}
    def add(t):
        t=t.strip(' ,.()'); t=re.sub(r's*일부$','',t)
        t=re.sub(r'\s+',' ',t)
        if not t or t in ('일부','지하') or (re.match(r'^[\d\W]',t) and not re.match(r'^[A-Za-z]',t)): return
        if re.fullmatch(r'[A-Za-z]\s*,?\s*[A-Za-z]?',t): return
        if re.fullmatch(r'[가동나동A-Z]동?',t) or t in ('지하','상가동','층'): return
        t=re.sub(r'\s*\d+동$','',t)
        cands[t]=cands.get(t,0)+1
    for a in list(addrs)+list(jibuns):
        a=str(a)
        m=re.search(r'\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*$',a)
        if m:
            inner=re.sub(r'\d[\d\s,~.\-]*호',' ',m.group(1))
            if ',' in inner:
                add(inner.split(',',1)[1])
        if ',' in a:
            tail=a.split(',',1)[1]
            tail=re.sub(r'\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$','',tail)
            # 층/호 토큰 제거
            tail=re.sub(r'(지하\s*\d*층?|\d+\s*\(?일부\)?\s*층|\d+층)',' ',tail)
            tail=re.sub(r'[\d\s,~.\-]*호',' ',tail)
            tail=re.sub(r'\b[A-Z]동\b|\d+동\b',' ',tail)
            tail=re.sub(r'[\d~.\-]+',' ',tail)
            add(tail)
        else:
            # 지번주소: 번지 뒤 건물명
            m=re.search(r'\d+(-\d+)?(번지)?\s+(.+)$',a)
            if m: 
                t=m.group(3); t=re.sub(r'(지하\s*\d*층?|\d+\s*\(?일부\)?\s*층|\d+층|[\d\s,~.\-]*호)',' ',t); add(t)
    if not cands: return None
    # 가장 흔한 후보, 동률이면 짧은 것
    best=sorted(cands.items(), key=lambda x:(-x[1], len(x[0])))[0][0]
    return best
