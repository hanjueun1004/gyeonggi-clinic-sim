#!/usr/bin/env python3
"""v3 교차경쟁 분류: 행정안전부 지방행정 인허가(의원/병원, 경기·강원, 조회일 2026-08-22) 원본.
반경은 후보지 좌표 기준 직선거리. 좌표 결측은 같은 지번/도로명 건물 → 같은 법정동 중앙값 순으로 보정."""
import pandas as pd, numpy as np, re, json

df = pd.read_pickle('/workspace/clinic-sim-gyeonggi/v3/all3.pkl').reset_index(drop=True)
txt = open('/workspace/clinic-sim-gyeonggi/web/src/engine.ts').read()
sites = {m[0]: (float(m[1]), float(m[2])) for m in re.findall(r'id: "(\w+)",[\s\S]*?lat: ([\d.]+),\s*lng: ([\d.]+)', txt)}

def hav(a, b, c, d):
    R = 6371000.0; p1 = np.radians(a); p2 = np.radians(c)
    return 2 * R * np.arcsin(np.sqrt(np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(d - b) / 2) ** 2))

SPEC_ANY = r'내과|소아|이비인후|산부인|안과|정신|비뇨|외과|가정의학|신경과|영상의학|진단검사|결핵|예방의학|직업환경|병리|방사선|치과|응급의학|핵의학|재활의학|정형외과|신경외과|마취|통증|피부과|한방|요양'
PAIN_SPEC = r'정형외과|신경외과|마취통증|통증의학|재활의학'
PAIN_KW = r'통증|도수|척추|관절|마디|프롤로|신경외과|재활|정형|튼튼|바로척|본척|척척|제통|안아픈|운동하는'
SKIN_SPEC = r'피부과'
SKIN_PLASTIC = r'성형외과'
SKIN_KW = r'피부|스킨|skin|미용|뷰티|beauty|리프팅|리프트|lift|레이저|laser|비만|다이어트|에스테틱|aesthetic|톡스|tox|필러|탄력|동안|미인|\uc0b0?美|스노우|블리비|밴스|메이퓨어|톤즈|에버스|리엔장|닥터디자이너|타토아|유앤아이|365MC'
SKIN_BRAND_VERIFIED = ['스노우','블리비','밴스','메이퓨어','톤즈','톡스앤필','타토아','리엔장','닥터에버스','유앤아이','닥터디자이너','365MC']

def classify(name, btype):
    """returns (category, basis) category in km, km_hosp, pain_spec, pain_hosp, pain_kw, skin_spec, skin_plastic, skin_kw, general, other"""
    n = str(name or ''); b = str(btype or '')
    if b in ('치과의원', '치과병원', '보건소', '보건지소', '보건진료소', '조산원', '보건의료원') or '치과' in n:
        return 'other', ''
    if b == '한방병원':
        return 'km_hosp', '업태=한방병원'
    if b == '한의원' or '한의원' in n:
        return 'km', '업태=한의원'
    if b in ('요양병원(일반요양병원)', '요양병원(노인병원)', '정신병원'):
        return 'other', ''
    if b in ('병원', '종합병원'):
        if re.search(PAIN_SPEC + r'|척|관절|척추|튼튼|나누리|바른세상|나우|예스', n):
            return 'pain_hosp', '병원급 기관명 근골격·재활'
        if b == '종합병원':
            return 'pain_hosp', '종합병원(정형외과·신경외과 등 개설)'
        if re.search(SKIN_SPEC + '|' + SKIN_PLASTIC, n):
            return 'skin_hosp', '병원급 피부·성형'
        return 'hosp_unclassified', '병원급(기관명에 진료과 없음)'
    # 의원급
    if re.search(PAIN_SPEC, n):
        return 'pain_spec', '표시과목명 포함'
    if re.search(SKIN_SPEC, n):
        return 'skin_spec', '표시과목명 포함'
    if re.search(SKIN_PLASTIC, n):
        return 'skin_plastic', '성형외과(미용 시술)'
    if re.search(SPEC_ANY, n):
        return 'other', '타 표시과목'
    # 일반의원 '○○의원'
    if re.search(PAIN_KW, n):
        return 'pain_kw', '일반의원 기관명 통증 키워드'
    if re.search(SKIN_KW, n):
        return 'skin_kw', '일반의원 기관명 미용·피부 키워드/브랜드'
    return 'general', '일반의원(분류 불가)'

df['cat'], df['basis'] = zip(*[classify(n, b) for n, b in zip(df['사업장명'], df['업태구분명'])])
df.to_pickle('/workspace/clinic-sim-gyeonggi/v3/classified.pkl')

R_MAIN = 1000
out = {}
for k, (la, ln) in sites.items():
    d = hav(la, ln, df.lat.values, df.lng.values)
    df['_d'] = d
    res = {'coordMissingExcluded': int(((df.coordSrc == 'missing')).sum())}
    for R in (1000, 3000):
        sub = df[(df._d <= R) & (df.st == 'open')]
        c = sub.cat.value_counts().to_dict()
        gen_all = sub[sub['업태구분명'].eq('의원') & ~sub['사업장명'].fillna('').str.contains(SPEC_ANY)]
        res[f'r{R}'] = {
            'counts': c,
            'generalClinicsTotal': int(len(gen_all)),
            'generalUnclassified': int((gen_all.cat == 'general').sum()),
            'imputedCoords': int((sub.coordSrc != 'original').sum()),
            'names': {cat: sorted(sub[sub.cat == cat]['사업장명'].astype(str).tolist()) for cat in ['km','km_hosp','pain_spec','pain_hosp','pain_kw','skin_spec','skin_plastic','skin_kw','hosp_unclassified']},
            'generalNames': sorted(gen_all[gen_all.cat == 'general']['사업장명'].astype(str).tolist()),
        }
    # 3년 폐업 (폐업일자 >= 2023-08-22) 1km
    cl = df[(df._d <= 1000) & (df.st == 'closed')]
    cl = cl[cl['폐업일자'].astype(str).str[:10] >= '2023-08-22']
    res['closed3y_r1000'] = cl.cat.value_counts().to_dict()
    out[k] = res

json.dump(out, open('/workspace/clinic-sim-gyeonggi/v3/competition_v3_raw.json', 'w'), ensure_ascii=False, indent=1)
for k, r in out.items():
    c = r['r1000']['counts']
    print(k, {x: c.get(x, 0) for x in ['km','km_hosp','pain_spec','pain_hosp','pain_kw','skin_spec','skin_plastic','skin_kw','general','hosp_unclassified']}, 'genTotal', r['r1000']['generalClinicsTotal'])
    print('   pain_kw:', r['r1000']['names']['pain_kw'], ' skin_kw:', r['r1000']['names']['skin_kw'], ' hosp:', r['r1000']['names']['pain_hosp'], r['r1000']['names']['hosp_unclassified'])
    print('   general:', r['r1000']['generalNames'])
