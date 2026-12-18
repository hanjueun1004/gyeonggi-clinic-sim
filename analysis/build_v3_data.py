#!/usr/bin/env python3
"""경기·원주 한의원 개원 시뮬레이터 v3 데이터 엔진
- 교차경쟁 정밀화(일반의·병원급 포함), 2SFCA, 주민특성 4지표, AHP 기본점수
- 실측(measured)과 추정·가정(assumed)을 필드 단위로 구분해 기록한다.
"""
import json, math, re
import numpy as np, pandas as pd

BASE = '/workspace/clinic-sim-gyeonggi'
df = pd.read_pickle(f'{BASE}/v3/classified.pkl').reset_index(drop=True)
txt = open(f'{BASE}/web/src/engine.ts').read()
sites = {m[0]: (float(m[1]), float(m[2])) for m in re.findall(r'id: "(\w+)",[\s\S]*?lat: ([\d.]+),\s*lng: ([\d.]+)', txt)}
ORDER = ['samsong','suji','dongtan','gwanggyo','misa','pangyo','dangye','jijeong','bangok','usan','dangu','musil']

def hav(a, b, c, d):
    R = 6371000.0; p1 = np.radians(a); p2 = np.radians(c)
    return 2 * R * np.arcsin(np.sqrt(np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(d - b) / 2) ** 2))

# 병원급 동일 기관 중복 인허가(같은 이름·1km 이내) 제거
keep = np.ones(len(df), bool)
hosp_mask = df['업태구분명'].isin(['병원','종합병원','한방병원']).values
for i in range(len(df)):
    if not keep[i] or not hosp_mask[i]: continue
    for j in range(i + 1, len(df)):
        if keep[j] and hosp_mask[j] and df.at[i,'사업장명'] == df.at[j,'사업장명'] and df.at[i,'st'] == df.at[j,'st']:
            if hav(df.at[i,'lat'], df.at[i,'lng'], df.at[j,'lat'], df.at[j,'lng']) < 1000:
                # 좌표 원본을 우선 보존
                if df.at[j,'coordSrc'] == 'original' and df.at[i,'coordSrc'] != 'original':
                    keep[i] = False; break
                keep[j] = False
dup_removed = int((~keep).sum())
df = df[keep].reset_index(drop=True)

SPEC_ANY = r'내과|소아|이비인후|산부인|안과|정신|비뇨|외과|가정의학|신경과|영상의학|진단검사|결핵|예방의학|직업환경|병리|방사선|치과|응급의학|핵의학|재활의학|정형외과|신경외과|마취|통증|피부과|한방|요양'
df['isGeneralClinic'] = df['업태구분명'].eq('의원') & ~df['사업장명'].fillna('').str.contains(SPEC_ANY)

# ---------- 1. 교차경쟁 (반경 1km, 영업중) ----------
open_df = df[(df.st == 'open') & df.lat.notna()]
comp = {}
pool_g = pool_skin = pool_pain = 0
tmp = {}
for k in ORDER:
    la, ln = sites[k]
    d = hav(la, ln, df.lat.values, df.lng.values)
    sub = df[(d <= 1000) & (df.st == 'open')].copy(); sub['distM'] = d[(d <= 1000) & (df.st == 'open')]
    c = sub.cat.value_counts().to_dict()
    g = sub[sub.isGeneralClinic]
    row = {
        'km': int(c.get('km', 0)), 'kmHosp': int(c.get('km_hosp', 0)),
        'painSpec': int(c.get('pain_spec', 0)), 'painHosp': int(c.get('pain_hosp', 0)), 'painKw': int(c.get('pain_kw', 0)),
        'skinSpec': int(c.get('skin_spec', 0)), 'skinPlastic': int(c.get('skin_plastic', 0)), 'skinKw': int(c.get('skin_kw', 0)),
        'generalTotal': int(len(g)), 'generalUnclassified': int((g.cat == 'general').sum()),
        'hospUnclassified': int(c.get('hosp_unclassified', 0)),
        'imputedCoordCount': int((sub.coordSrc != 'original').sum()),
        'names': {cat: sorted(sub[sub.cat == cat]['사업장명'].astype(str)) for cat in ['pain_spec','pain_hosp','pain_kw','skin_spec','skin_plastic','skin_kw','km_hosp','hosp_unclassified']},
        'generalUnclassifiedNames': sorted(g[g.cat == 'general']['사업장명'].astype(str)),
    }
    pool_g += row['generalTotal']; pool_skin += row['skinKw']; pool_pain += row['painKw']
    tmp[k] = row
skin_share = pool_skin / pool_g
pain_share = pool_pain / pool_g
for k, row in tmp.items():
    row['skinEstFromUnclassified'] = round(row['generalUnclassified'] * skin_share, 1)
    row['painEstFromUnclassified'] = round(row['generalUnclassified'] * pain_share, 1)
    row['painTotal'] = round(row['painSpec'] + row['painHosp'] + row['painKw'] + row['painEstFromUnclassified'], 1)
    row['skinTotal'] = round(row['skinSpec'] + row['skinPlastic'] + row['skinKw'] + row['skinEstFromUnclassified'], 1)
    # 경쟁 리스트(거리 포함) — C_comp 거리감쇠용
    la, ln = sites[k]
    d = hav(la, ln, df.lat.values, df.lng.values)
    sub = df[(d <= 1000) & (df.st == 'open')].copy(); sub['distM'] = d[(d <= 1000) & (df.st == 'open')]
    row['list'] = [{'name': str(n), 'cat': c_, 'distM': int(round(dm)), 'coordSrc': cs} for n, c_, dm, cs in zip(sub['사업장명'], sub.cat, sub.distM, sub.coordSrc) if c_ not in ('other',)]
    comp[k] = row

# ---------- 2. 2SFCA ----------
# 수요점: 법정동 단위 의료기관 좌표 중앙값. 인구는 행정안전부 주민등록 행정동 인구(2026.11, 우아인구 정리본)를 법정동에 대응.
# (시도/시군 키, 법정동) -> (행정동 인구 합, 대응 설명)
POP = {
 ('고양시','삼송동'): (50062, '삼송1동+삼송2동'), ('고양시','동산동'): (0, '삼송1·2동에 합산'), ('고양시','신원동'): (0, '삼송1·2동에 합산'),
 ('고양시','오금동'): (0, '삼송1·2동에 합산'), ('고양시','원흥동'): (0, '삼송1·2동에 합산'),
 ('고양시','도내동'): (27677, '화전동(법정동 도내동 포함, 근사 대응)'), ('고양시','관산동'): (32704, '관산동'),
 ('고양시','성사동'): (33748, '성사1동+성사2동'), ('고양시','주교동'): (9983, '주교동'), ('고양시','화정동'): (65787, '화정1동+화정2동'),
 ('고양시','행신동'): (87932, '행신1~4동'), ('고양시','고양동'): (26843, '고양동'),
 ('용인시','풍덕천동'): (71017, '풍덕천1동+풍덕천2동'), ('용인시','풍덕천1동'): (0, '풍덕천동에 합산'), ('용인시','풍덕천2동'): (0, '풍덕천동에 합산'),
 ('용인시','보정동'): (36146, '보정동'), ('용인시','신봉동'): (40931, '신봉동'), ('용인시','성복동'): (54503, '성복동'),
 ('용인시','동천동'): (50821, '동천동'), ('용인시','죽전동'): (71966, '죽전1~3동'), ('용인시','상현동'): (78908, '상현1~3동'), ('용인시','상현1동'): (0, '상현동에 합산'),
 ('용인시','마북동'): (33543, '마북동'), ('용인시','구갈동'): (39771, '구갈동'), ('용인시','신갈동'): (36021, '신갈동'),
 ('성남시','구미동'): (43896, '구미동+구미1동'), ('성남시','금곡동'): (26579, '분당구 금곡동'),
 ('화성시','여울동'): (47099, '동탄6동(인구 47,099) — 법정동 여울동 인구 44,649와 근사'), ('화성시','오산동'): (0, '여울동(동탄역)에 합산'),
 ('화성시','청계동'): (52518, '동탄4동(=청계동, 인구 52,518 일치)'), ('화성시','영천동'): (47881, '동탄5동(인구 47,881) — 영천동 47,669와 근사'),
 ('화성시','반송동'): (49968, '동탄1동(인구 49,968) — 반송동 69,475 중 일부, 보수적'), ('화성시','석우동'): (0, '반송동에 포함 가정'),
 ('화성시','목동'): (33763, '동탄2동(인구 33,763) — 목동 32,062와 근사'), ('화성시','송동'): (0, '목동에 포함 가정'),
 ('화성시','능동'): (39826, '동탄3동(인구 39,826 = 능동)'), ('화성시','산척동'): (57609, '동탄7동(인구 57,609) — 산척동 43,433보다 큼(인근 포함)'),
 ('화성시','장지동'): (40609, '동탄8동(인구 40,609 = 장지동)'),
 ('수원시','이의동'): (53882, '광교1동'), ('수원시','하동'): (28424, '광교2동'),
 ('수원시','원천동'): (45807, '원천동'), ('수원시','우만동'): (33144, '우만1동+우만2동'), ('수원시','우만1동'): (0, '우만동 합산'), ('수원시','우만2동'): (0, '우만동 합산'),
 ('수원시','연무동'): (16760, '연무동'), ('수원시','매탄동'): (85886, '매탄1~4동'), ('수원시','매탄1동'): (0, '매탄동 합산'), ('수원시','매탄3동'): (0, '매탄동 합산'),
 ('수원시','영덕동'): (53492, '영덕1동+영덕2동'), ('수원시','인계동'): (45234, '인계동'), ('수원시','영통동'): (86496, '영통1~3동'),
 ('수원시','영통1동'): (0, '영통동 합산'), ('수원시','영통2동'): (0, '영통동 합산'), ('수원시','망포동'): (69421, '망포1동+망포2동'),
 ('수원시','권선동'): (69897, '권선1동+권선2동'), ('수원시','조원동'): (43976, '조원1동+조원2동'), ('수원시','조원1동'): (0, '조원동 합산'),
 ('수원시','화서동'): (43798, '화서1동+화서2동'), ('수원시','화서1동'): (0, '화서동 합산'), ('수원시','송죽동'): (17854, '송죽동'),
 ('수원시','영화동'): (17622, '영화동'), ('수원시','지동'): (11551, '지동'), ('수원시','매교동'): (21683, '매교동'),
 ('수원시','고등동'): (18968, '팔달구 고등동'), ('수원시','정자동'): (109726, '장안구 정자1~3동'), ('수원시','정자2동'): (0, '정자동 합산'),
 ('수원시','세류동'): (52612, '세류1~3동'), ('수원시','세류1동'): (0, '세류동 합산'), ('수원시','세류2동'): (0, '세류동 합산'), ('수원시','세류3동'): (0, '세류동 합산'),
 ('하남시','망월동'): (129931, '미사1동+미사2동+미사3동'), ('하남시','풍산동'): (0, '미사 행정동에 합산'),
 ('하남시','덕풍동'): (58237, '덕풍1~3동'), ('하남시','신장동'): (51763, '신장1동+신장2동'), ('하남시','창우동'): (0, '신장동에 포함 가정'),
 ('하남시','감일동'): (39610, '감일동'), ('하남시','초이동'): (2790, '초이동'), ('남양주시','와부읍'): (59392, '와부읍'), ('남양주시','다산동'): (142452, '다산1동+다산2동'),
 ('성남시','삼평동'): (23339, '삼평동'), ('성남시','백현동'): (26015, '백현동'), ('성남시','판교동'): (26221, '판교동'), ('성남시','운중동'): (38928, '운중동'),
 ('성남시','이매동'): (37127, '이매1동+이매2동'), ('성남시','서현동'): (47730, '서현1동+서현2동'), ('성남시','수내동'): (41245, '수내1~3동'),
 ('성남시','수내1동'): (0, '수내동 합산'), ('성남시','수내2동'): (0, '수내동 합산'), ('성남시','야탑동'): (68402, '야탑1~3동'),
 ('성남시','정자동'): (73077, '분당구 정자1동+정자2동+정자동'), ('성남시','분당동'): (24307, '분당동'),
 ('성남시','시흥동'): (3698, '수정구 시흥동'), ('성남시','고등동'): (11636, '수정구 고등동'), ('성남시','도촌동'): (25452, '도촌동'),
 ('성남시','성남동'): (31885, '성남동'), ('성남시','하대원동'): (19458, '하대원동'),
 ('원주시','단계동'): (26121, '단계동'), ('원주시','무실동'): (38684, '무실동'), ('원주시','단구동'): (42595, '단구동'), ('원주시','우산동'): (12850, '우산동'),
 ('원주시','반곡동'): (53345, '반곡관설동'), ('원주시','관설동'): (0, '반곡관설동에 합산'), ('원주시','가곡리'): (33228, '지정면'),
 ('원주시','일산동'): (7858, '일산동'), ('원주시','중앙동'): (2030, '중앙동'), ('원주시','학성동'): (3970, '학성동'), ('원주시','개운동'): (11383, '개운동'),
 ('원주시','명륜동'): (24907, '명륜1동+명륜2동'), ('원주시','명륜1동'): (0, '명륜동 합산'), ('원주시','명륜2동'): (0, '명륜동 합산'),
 ('원주시','태장동'): (36178, '태장1동+태장2동'), ('원주시','태장2동'): (0, '태장동 합산'), ('원주시','봉산동'): (6859, '봉산동'), ('원주시','행구동'): (8156, '행구동'),
 ('원주시','흥업리'): (9512, '흥업면'), ('원주시','문막읍'): (16599, '문막읍'),
}
df['city'] = df['시군구'].astype(str).str.split().str[0]
# 수요점 좌표: 법정동별 기관 좌표 중앙값
pts = {}
valid = df[df.lat.notna() & df.dong.notna()]
for (city, dong), g in valid.groupby(['city', 'dong']):
    pts[(city, dong)] = (float(g.lat.median()), float(g.lng.median()))
demand = []
unmapped = {}
for key, (pop, note) in POP.items():
    if key not in pts: continue
    if pop > 0:
        demand.append({'key': f'{key[0]} {key[1]}', 'pop': pop, 'lat': pts[key][0], 'lng': pts[key][1], 'note': note})

D0 = 3000.0  # 집수구역 반경(가정)
BETA = 2.0   # 거리감쇠 가우시안 계수(가정)
def W(d):
    d = np.asarray(d, float)
    w = np.exp(-0.5 * (d / (D0 / 2)) ** BETA)
    return np.where(d <= D0, w, 0.0)

# 공급지: 한의원 1.0, 한방병원 2.0(가정 규모), 통증 교차경쟁 가중
SUP_W = {'km': 1.0, 'km_hosp': 2.0, 'pain_spec': 0.45, 'pain_hosp': 0.8, 'pain_kw': 0.30}
sup = df[(df.st == 'open') & df.lat.notna() & df.cat.isin(list(SUP_W))].copy()
sup['S'] = sup.cat.map(SUP_W)
# 일반의원 미분류분 중 통증 추정 비중을 공급에 추가(추정)
gen_un = df[(df.st == 'open') & df.lat.notna() & (df.cat == 'general')].copy()
gen_un['S'] = 0.30 * pain_share
sup = pd.concat([sup, gen_un])

dlat = np.array([p['lat'] for p in demand]); dlng = np.array([p['lng'] for p in demand]); dpop = np.array([p['pop'] for p in demand], float)
Rj = []
for _, r in sup.iterrows():
    dd = hav(r.lat, r.lng, dlat, dlng)
    denom = float(np.sum(dpop * W(dd)))
    Rj.append(r.S / denom if denom > 0 else 0.0)
sup['Rj'] = Rj
sfca = {}
for k in ORDER:
    la, ln = sites[k]
    dd = hav(la, ln, sup.lat.values, sup.lng.values)
    A = float(np.sum(sup.Rj.values * W(dd)))
    n_sup = int(((dd <= D0)).sum())
    # 수요 포착: 반경 d0 내 수요인구(감쇠 전)
    ddk = hav(la, ln, dlat, dlng)
    sfca[k] = {'A': A, 'supplyPoints': n_sup, 'demandPopInD0': int(dpop[ddk <= D0].sum())}
Avals = np.array([sfca[k]['A'] for k in ORDER])
Amed = float(np.median(Avals))
for k in ORDER:
    # 공급공백(기회) 지수: 12곳 중앙값 대비 접근성(공급밀도)의 역비. 1.0 = 중앙값, >1 = 공급 부족(기회)
    sfca[k]['gapIndex'] = Amed / sfca[k]['A'] if sfca[k]['A'] > 0 else None
    sfca[k]['Aper100k'] = sfca[k]['A'] * 1e5

# ---------- 3. 주민 특성 ----------
DEMO = {
 # elderly %, 3년 인구증감 %, 평당가(만원/3.3㎡), 가격 출처 법정동, 향후 입주(세대, 출처 확인분)
 'samsong':  {'elderly': round((22199*15.1 + 27863*20.3)/50062, 1), 'elderlySrc': '삼송1동 15.1%·삼송2동 20.3% 인구가중', 'pop3y': round(((22199+27863)/(21845+28529)-1)*100, 1), 'price': 3415, 'priceDong': '삼송동', 'pipeline': 0, 'pipelineNote': '확인된 예정 물량 없음(미조사 아님: 공개 목록에서 확인 못함)'},
 'suji':     {'elderly': round((29878*17.4 + 41139*10.8)/71017, 1), 'elderlySrc': '풍덕천1동 17.4%·풍덕천2동 10.8% 인구가중', 'pop3y': round(((29878+41139)/(35218+41525)-1)*100, 1), 'pop3yNote': '풍덕천1동 2026년 -13.9%는 행정동 경계 조정 가능성', 'price': 4569, 'priceDong': '풍덕천동', 'pipeline': 0, 'pipelineNote': '리모델링 추진 단지는 있으나 세대수 미확인'},
 'dongtan':  {'elderly': 4.9, 'elderlySrc': '동탄4동(=청계동) 4.9%', 'pop3y': None, 'pop3yNote': '행정동 개편으로 3년 추이 미제공', 'price': 4245, 'priceDong': '청계동', 'pipeline': 0, 'pipelineNote': '확인된 예정 물량 없음'},
 'gwanggyo': {'elderly': 8.2, 'elderlySrc': '광교1동 8.2%', 'pop3y': 1.5, 'price': 4830, 'priceDong': '이의동', 'pipeline': 0, 'pipelineNote': '확인된 예정 물량 없음'},
 'misa':     {'elderly': 11.5, 'elderlySrc': '미사1동 11.5%', 'pop3y': 0.7, 'price': 5061, 'priceDong': '망월동', 'pipeline': 0, 'pipelineNote': '하남교산은 미사 생활권 밖이라 제외'},
 'pangyo':   {'elderly': 14.6, 'elderlySrc': '삼평동 14.6%', 'pop3y': -2.7, 'price': 8879, 'priceDong': '삼평동', 'pipeline': 0, 'pipelineNote': '대장동 입주 완료, 추가 예정 물량 미확인'},
 'dangye':   {'elderly': 21.4, 'elderlySrc': '단계동 21.4%', 'pop3y': round((26121/28232-1)*100, 1), 'price': 793, 'priceDong': '단계동', 'pipeline': 0, 'pipelineNote': '원주역세권 물량은 단계동 생활권 인접하나 위치 불명확해 제외'},
 'jijeong':  {'elderly': 10.7, 'elderlySrc': '지정면 10.7%', 'pop3y': round((33228/29834-1)*100, 1), 'price': 1207, 'priceDong': '지정면 가곡리', 'pipeline': 0, 'pipelineNote': '확인된 예정 물량 없음'},
 'bangok':   {'elderly': 10.5, 'elderlySrc': '반곡관설동 10.5%', 'pop3y': round((53345/47130-1)*100, 1), 'price': 1220, 'priceDong': '반곡동', 'pipeline': 0, 'pipelineNote': '원주 롯데캐슬 시그니처 922세대는 2025.12 입주 완료(3년 증가 +13.2%에 반영)'},
 'usan':     {'elderly': 22.4, 'elderlySrc': '우산동 22.4%', 'pop3y': round((12850/13372-1)*100, 1), 'price': 883, 'priceDong': '우산동', 'pipeline': 0, 'pipelineNote': '확인된 예정 물량 없음'},
 'dangu':    {'elderly': 17.8, 'elderlySrc': '단구동 17.8%', 'pop3y': round((42595/43089-1)*100, 1), 'price': 767, 'priceDong': '단구동', 'pipeline': 353, 'pipelineNote': '원주 모아엘가 그랑데 2027.02 입주 353세대(아공맵·한국부동산원 입주예정물량)'},
 'musil':    {'elderly': 14.5, 'elderlySrc': '무실동 14.5%', 'pop3y': round((38684/35317-1)*100, 1), 'price': 1431, 'priceDong': '무실동', 'pipeline': 560, 'pipelineNote': '원주무실지구 A-2블록 공공분양 560세대 2028.04 입주(아공맵)'},
}
prices = [DEMO[k]['price'] for k in ORDER]
lp = np.log(prices); pmin, pmax = lp.min(), lp.max()
for k in ORDER:
    dm = DEMO[k]
    dm['spendingIndex'] = round(float((math.log(dm['price']) - pmin) / (pmax - pmin) * 100), 1)  # 0~100, 12곳 내 로그 정규화
    g = dm['pop3y'] if dm['pop3y'] is not None else 0.0
    dm['growthIndex'] = round(max(0.0, min(100.0, 50 + g * 3 + dm['pipeline'] / 50)), 1)

json.dump({'dupRemoved': dup_removed, 'pool': {'general': pool_g, 'skinKw': pool_skin, 'painKw': pool_pain, 'skinShare': skin_share, 'painShare': pain_share},
           'competition': comp, 'sfca': sfca, 'demandPoints': demand, 'demo': DEMO, 'sfcaParams': {'d0': D0, 'beta': BETA, 'supplyWeights': SUP_W, 'Amedian': Amed}},
          open(f'{BASE}/v3/v3_data.json', 'w'), ensure_ascii=False, indent=1)
print('dup removed', dup_removed, 'pool', pool_g, pool_skin, pool_pain, round(skin_share,3), round(pain_share,3), 'demand pts', len(demand))
for k in ORDER:
    c = comp[k]; s = sfca[k]; dm = DEMO[k]
    print(f"{k:9s} KM {c['km']}+{c['kmHosp']} | pain spec {c['painSpec']} hosp {c['painHosp']} kw {c['painKw']} est {c['painEstFromUnclassified']} = {c['painTotal']} | skin spec {c['skinSpec']} plast {c['skinPlastic']} kw {c['skinKw']} est {c['skinEstFromUnclassified']} = {c['skinTotal']} | gen {c['generalTotal']}/{c['generalUnclassified']} | 2SFCA A {s['A']*1e5:.3f}/10만 gap {s['gapIndex']:.2f} pop {s['demandPopInD0']} | old {dm['elderly']} 3y {dm['pop3y']} price {dm['price']} spend {dm['spendingIndex']} growth {dm['growthIndex']}")
