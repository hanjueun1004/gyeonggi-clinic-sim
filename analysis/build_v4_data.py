#!/usr/bin/env python3
"""v4: 실제 건물(동일 도로명주소 클러스터) 단위 데이터.
원천: 행정안전부 지방행정 인허가 의원·병원 개폐업(경기·강원, 조회일 2026-08-22) = v3/classified.pkl
- 건물 = 같은 도로명주소(도로명+건물번호, '-0' 접미 동일 처리) 클러스터. 좌표는 원본 좌표(coordSrc=original) 중앙값.
- 좌표가 보정(imputed)된 기관만 있는 건물은 건물 좌표를 확정할 수 없어 후보에서 제외.
출력: v4/buildings_v4.json, web/src/v4data.json
"""
import json, math, re, urllib.request, os
import numpy as np, pandas as pd
exec(open('/workspace/clinic-sim-gyeonggi/v4/clusters.py').read().split("def bname")[0])

PICK = {
 'samsong': [('hub','동송로 69','명빌딩'), ('gap','동송로 61','서연프라자'), ('apt','동송로 33','이편한세상시티삼송 상가동')],
 'suji':    [('hub','풍덕천로 122','하나로프라자'), ('gap','문정로 15','평은프라자'), ('apt','정평로 40-1','거묵상가1')],
 'dongtan': [('hub','동탄대로 537','라스플로레스'), ('gap','동탄대로19길 10','신유메디프라자'), ('apt','동탄광역환승로 73','동탄역 반도유보라 아이비파크 8.0')],
 'gwanggyo':[('hub','센트럴타운로 98','경현빌딩'), ('gap','도청로17번길 10','성희프라자'), ('apt','법조로 25','광교 SK VIEW Lake')],
 'misa':    [('hub','미사강변동로 82','서건 미사 메트로타워'), ('gap','미사강변남로 87','스타파크'), ('apt','미사강변중앙로 226','우성르보아파크')],
 'pangyo':  [('hub','분당내곡로 131','판교테크원'), ('gap','판교역로 152','알파돔타워'), ('apt','대왕판교로606번길 58','판교푸르지오월드마크')],
 'dangye':  [('gap','봉화로 22','더파크타워'), ('gap','봉화로 31','시재메디타워'), ('apt','백간길 25','SG프라자')],
 'jijeong': [('hub','신지정로 216',None), ('gap','신지정로 266',None), ('apt','신지정로 322-1','센텀뷰')],
 'bangok':  [('hub','양지로 4','더조은메디컬빌딩'), ('gap','혁신로 53',None), ('apt','입춘로 110','파라다이스프라자')],
 'usan':    [('gap','모란1길 70','수정프라자'), ('apt','모란1길 79',None), ('hub','모란1길 75',None)],
 'dangu':   [('hub','서원대로 406','리더스타워'), ('gap','서원대로 502','골드프라자'), ('apt','단구로 398','청솔3차아파트 상가(가온프라자)')],
 'musil':   [('gap','능라동길 61','정한타워'), ('hub','능라동길 51','시네시티타워'), ('apt','시청로 84','애드피아빌딩')],
}
ROLE_LABEL = {'hub':'역세권·중심 메디컬', 'gap':'한의원 미입점 상가', 'apt':'배후 주거·근린 상가'}
DEFAULT = {k: 0 for k in PICK}  # 각 후보의 첫 번째를 대표 건물로

v3 = json.load(open(f'{BASE}/v3/v3_data.json', encoding='utf-8'))
POOL = v3['pool']; SKIN_SHARE = POOL['skinShare']; PAIN_SHARE = POOL['painShare']
SPEC_ANY = r'내과|소아|이비인후|산부인|안과|정신|비뇨|외과|가정의학|신경과|영상의학|진단검사|결핵|예방의학|직업환경|병리|방사선|치과|응급의학|핵의학|재활의학|정형외과|신경외과|마취|통증|피부과|한방|요양'

openo = df[(df.st == 'open') & df.lat.notna()].copy()

# ---------- 표고 (Open-Meteo, 캐시) ----------
ELEV_CACHE = f'{BASE}/v4/elev_cache.json'
cache = json.load(open(ELEV_CACHE)) if os.path.exists(ELEV_CACHE) else {}
def elevations(pts):
    need = [p for p in pts if f'{p[0]:.6f},{p[1]:.6f}' not in cache]
    for i in range(0, len(need), 90):
        ch = need[i:i+90]
        url = 'https://api.open-meteo.com/v1/elevation?latitude=' + ','.join(f'{p[0]:.6f}' for p in ch) + '&longitude=' + ','.join(f'{p[1]:.6f}' for p in ch)
        res = json.load(urllib.request.urlopen(url, timeout=30))
        for p, e in zip(ch, res['elevation']):
            cache[f'{p[0]:.6f},{p[1]:.6f}'] = e
    json.dump(cache, open(ELEV_CACHE, 'w'))
    return [cache[f'{p[0]:.6f},{p[1]:.6f}'] for p in pts]

def cluster(bk):
    g = df[df.bkey == bk]
    go = g[(g.st == 'open')]
    orig = go[go.coordSrc == 'original']
    return g, go, orig

def find_key(site, suffix):
    la, ln = SITES[site]
    keys = [b for b in df.bkey.unique() if b.endswith(' ' + suffix) or b.endswith(suffix)]
    best = None
    for b in keys:
        g, go, orig = cluster(b)
        if len(orig) == 0: continue
        d = hav(la, ln, orig.lat.median(), orig.lng.median())
        if d <= 1000 and (best is None or d < best[1]): best = (b, d)
    assert best, (site, suffix)
    return best[0]

CATS = ['km','km_hosp','pain_spec','pain_hosp','pain_kw','skin_spec','skin_plastic','skin_kw','general','hosp_unclassified','other']
def radius_stats(la, ln, exclude_same_bk=None):
    d = hav(la, ln, openo.lat.values, openo.lng.values)
    sub = openo[d <= 1000].copy(); sub['d'] = d[d <= 1000]
    c = sub.cat.value_counts().to_dict()
    gen_un = int(((sub.cat == 'general')).sum())
    kmall = sub[sub.cat.isin(['km','km_hosp'])]
    nearest = None
    if len(kmall):
        i = kmall.d.idxmin(); nearest = {'name': str(kmall.at[i,'사업장명']), 'distM': int(round(kmall.at[i,'d'])), 'cat': kmall.at[i,'cat']}
    return {
        'km': int(c.get('km',0)), 'kmHosp': int(c.get('km_hosp',0)),
        'painSpec': int(c.get('pain_spec',0)), 'painHosp': int(c.get('pain_hosp',0)), 'painKw': int(c.get('pain_kw',0)),
        'skinSpec': int(c.get('skin_spec',0)), 'skinPlastic': int(c.get('skin_plastic',0)), 'skinKw': int(c.get('skin_kw',0)),
        'generalUnclassified': gen_un,
        'painTotal': round(c.get('pain_spec',0)+c.get('pain_hosp',0)+c.get('pain_kw',0)+gen_un*PAIN_SHARE, 1),
        'skinTotal': round(c.get('skin_spec',0)+c.get('skin_plastic',0)+c.get('skin_kw',0)+gen_un*SKIN_SHARE, 1),
        'nearestKm': nearest,
    }

def synergy_kind(name, btype, cat):
    n = str(name)
    if '치과' in n or '치과' in str(btype): return '치과'
    for kw, lab in [('내과','내과'),('이비인후','이비인후과'),('정형외과','정형외과'),('신경외과','신경외과'),('피부과','피부과'),('안과','안과'),('소아','소아청소년과'),('산부인','산부인과'),('가정의학','가정의학과'),('비뇨','비뇨의학과'),('외과','외과'),('재활','재활의학과'),('마취통증','마취통증의학과'),('정신','정신건강의학과')]:
        if kw in n: return lab
    return '의원' if str(btype) == '의원' else str(btype)

buildings = {}
pts_needed = [SITES[k] for k in ORDER]
for k in ORDER:
    buildings[k] = []
    for idx, (role, suffix, nm) in enumerate(PICK[k]):
        bk = find_key(k, suffix)
        g, go, orig = cluster(bk)
        la, ln = float(orig.lat.median()), float(orig.lng.median())
        hla, hln = SITES[k]
        straight = float(hav(hla, hln, la, ln))
        same = []
        for _, r in go.iterrows():
            same.append({'name': str(r['사업장명']), 'cat': r['cat'], 'kind': ('한의원' if r['cat']=='km' else '한방병원' if r['cat']=='km_hosp' else synergy_kind(r['사업장명'], r['업태구분명'], r['cat'])), 'floor': None})
        km_same = sum(1 for s in same if s['cat'] in ('km','km_hosp'))
        synergy = sum(1 for s in same if s['cat'] not in ('km','km_hosp'))
        road = bk
        buildings[k].append({
            'id': f'{k}-{idx+1}', 'siteId': k, 'role': role, 'roleLabel': ROLE_LABEL[role],
            'buildingName': nm if nm else re.sub(r'^.*?(시|군|구)\s+', '', road) + ' 건물',
            'hasBuildingName': bool(nm),
            'roadAddress': road, 'bkey': bk,
            'lat': round(la, 6), 'lng': round(ln, 6),
            'coordSpreadM': round(float(max(orig.lat.max()-orig.lat.min(), 0) * 111000), 1),
            'sameBuildingClinics': same, 'sameBuildingCount': len(same),
            'sameBuildingKm': km_same, 'hasSameBuildingKm': km_same > 0, 'synergyCount': synergy,
            'distToHubM': int(round(straight)), 'walkToHubM': int(round(straight * 1.3)),
            'radius1km': radius_stats(la, ln),
            'isDefault': idx == DEFAULT[k],
            'sourceRecords': int(len(g)),
        })
        pts_needed.append((la, ln))

elev = elevations(pts_needed)
hub_elev = dict(zip(ORDER, elev[:len(ORDER)]))
j = len(ORDER)
for k in ORDER:
    for b in buildings[k]:
        e = elev[j]; j += 1
        b['elevationM'] = e
        b['hubElevationM'] = hub_elev[k]
        b['slopePct'] = round(abs(e - hub_elev[k]) / b['distToHubM'] * 100, 2) if b['distToHubM'] >= 30 else 0.0

# ---------- 클라이언트용 경쟁 기관 좌표 (각 후보지 3km 이내 합집합) ----------
code = {c: i for i, c in enumerate(CATS)}
mask = np.zeros(len(openo), bool)
for k in ORDER:
    la, ln = SITES[k]
    mask |= (hav(la, ln, openo.lat.values, openo.lng.values) <= 2600) & (openo.cat != 'other').values
pts = openo[mask]
bk_index = {}; blist = []
out_pts = []
for _, r in pts.iterrows():
    b = -1
    if r['coordSrc'] == 'original':
        key = r['bkey']
        if key not in bk_index:
            bk_index[key] = len(blist); blist.append(key)
        b = bk_index[key]
    out_pts.append([int(round(float(r.lat) * 1e5)), int(round(float(r.lng) * 1e5)), code[r['cat']], b])

clusters = []
for bi, key in enumerate(blist):
    g = df[(df.bkey == key) & (df.st == 'open')]
    clusters.append([sum(1 for c in g.cat if c in ('km', 'km_hosp')), int(sum(1 for c in g.cat if c not in ('km', 'km_hosp')))])

# 2SFCA 공급지 Rj (v3와 동일 계산)
D0 = 3000.0; BETA = 2.0
def W(d):
    d = np.asarray(d, float)
    return np.where(d <= D0, np.exp(-0.5 * (d / (D0 / 2)) ** BETA), 0.0)
SUP_W = {'km': 1.0, 'km_hosp': 2.0, 'pain_spec': 0.45, 'pain_hosp': 0.8, 'pain_kw': 0.30}
demand = v3['demandPoints']
dlat = np.array([p['lat'] for p in demand]); dlng = np.array([p['lng'] for p in demand]); dpop = np.array([p['pop'] for p in demand], float)
sup = df[(df.st == 'open') & df.lat.notna() & df.cat.isin(list(SUP_W))].copy(); sup['S'] = sup.cat.map(SUP_W)
gu = df[(df.st == 'open') & df.lat.notna() & (df.cat == 'general')].copy(); gu['S'] = 0.30 * PAIN_SHARE
sup = pd.concat([sup, gu])
Rj = []
for _, r in sup.iterrows():
    dd = hav(r.lat, r.lng, dlat, dlng); den = float(np.sum(dpop * W(dd)))
    Rj.append(r.S / den if den > 0 else 0.0)
sup['Rj'] = Rj
smask = np.zeros(len(sup), bool)
for k in ORDER:
    la, ln = SITES[k]
    smask |= hav(la, ln, sup.lat.values, sup.lng.values) <= 4500
supn = sup[smask]
sup_out = [[int(round(float(a) * 1e5)), int(round(float(b) * 1e5)), int(round(c * 1e10))] for a, b, c in zip(supn.lat, supn.lng, supn.Rj)]

def delta(rows):
    rows = sorted(rows, key=lambda r: (r[0], r[1]))
    out = []; pa = pb = 0
    for r in rows:
        out.append([r[0] - pa, r[1] - pb] + list(r[2:])); pa, pb = r[0], r[1]
    return out
out_pts = delta(out_pts)
sup_out = delta(sup_out)

# 검증: 기존 후보지 중심 좌표에서 2SFCA 재현
chk = {}
for k in ORDER:
    la, ln = SITES[k]
    dd = hav(la, ln, sup.lat.values, sup.lng.values)
    A = float(np.sum(sup.Rj.values * W(dd)))
    chk[k] = (round(v3['sfca'][k]['gapIndex'], 4), round(v3['sfcaParams']['Amedian'] / A, 4))

hubs = {k: {'lat': SITES[k][0], 'lng': SITES[k][1], 'elevationM': hub_elev[k]} for k in ORDER}
out = {
    'version': 'v4',
    'source': '행정안전부 지방행정 인허가 의원·병원 개폐업 원본(경기·강원, 조회일 2026-08-22). 건물 = 동일 도로명주소 클러스터, 좌표 = 원본 좌표 중앙값. 표고 = Open-Meteo Elevation API.',
    'hubs': hubs,
    'buildings': buildings,
    'cats': CATS,
    'points': out_pts,
    'clusters': clusters,
    'supply': sup_out,
    'demand': [[int(round(p['lat'] * 1e5)), int(round(p['lng'] * 5 and p['lng'] * 1e5)), p['pop']] for p in demand],
    'sfca': {'d0': D0, 'beta': BETA, 'Amedian': v3['sfcaParams']['Amedian']},
    'pool': {'skinShare': SKIN_SHARE, 'painShare': PAIN_SHARE},
    'walkFactor': 1.3,
}
json.dump(out, open(f'{BASE}/v4/buildings_v4.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
compact = dict(out); compact.pop('source', None)
import copy
cb = copy.deepcopy(buildings)
for k in cb:
    for b in cb[k]:
        for f in ['bkey', 'sourceRecords', 'coordSpreadM', 'siteId', 'sameBuildingCount']:
            b.pop(f, None)
        for c in b['sameBuildingClinics']:
            c.pop('floor', None)
compact['buildings'] = cb
json.dump(compact, open(f'{BASE}/web/src/v4data.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('points', len(out_pts), 'supply', len(sup_out), 'demand', len(demand))
print('2SFCA reproduce (v3, recomputed):', chk)
for k in ORDER:
    for b in buildings[k]:
        r = b['radius1km']
        print(f"{k:8s} {'*' if b['isDefault'] else ' '} {b['role']:3s} {b['buildingName'][:22]:22s} | {b['roadAddress']} | {b['lat']},{b['lng']} | hub {b['distToHubM']}m walk {b['walkToHubM']}m | elev {b['elevationM']} slope {b['slopePct']}% | same {b['sameBuildingCount']} km {b['sameBuildingKm']} syn {b['synergyCount']} | r1km km {r['km']}+{r['kmHosp']} pain {r['painTotal']} skin {r['skinTotal']} near {r['nearestKm']}")
