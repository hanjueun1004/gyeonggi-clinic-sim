#!/usr/bin/env python3
"""경기·원주 한의원 개원 시뮬레이터 v3
v2(실전 보정) 위에 다음을 추가한다.
 1) 교차경쟁 정밀화: 반경 1km 실측 좌표 기준, 통증=정형외과·신경외과·마취통증·재활의학과(의원+병원급)+통증 키워드 일반의원+미분류 일반의원 추정분
                    피부=피부과+성형외과+미용·피부 키워드/브랜드 일반의원+미분류 일반의원 추정분
 2) 2SFCA 공급공백(기회) 지수 → 신규 유입 보정
 3) 주민특성 4지표(비급여 결제력, 65세+, 주간 직장인 구조, 성장 지속성)
 4) AHP 종합 입지 점수(기본값; 현장 체크리스트는 웹에서 사용자 조정)
출력: sim_results.json (v3)
"""
import json, math, copy

BASE = '/workspace/clinic-sim-gyeonggi'
src = open(f'{BASE}/sim_engine_v2.py', encoding='utf-8').read()
ns = {}
exec(compile(src.split('print("\\n=== V2 REALISTIC MODE')[0], 'sim_engine_v2.py', 'exec'), ns)
simulate_v2 = ns['simulate']; CRISES = ns['CRISES']; opt_d = ns['opt_d']
V2_GG = {s['id']: s for s in ns['SITES']}

import sys
sys.path.insert(0, BASE)
sites_all = json.load(open(f'{BASE}/v3/sites_v2.json', encoding='utf-8'))
wonju_comp = json.load(open(f'{BASE}/data/wonju_competition.json', encoding='utf-8'))
v3 = json.load(open(f'{BASE}/v3/v3_data.json', encoding='utf-8'))

SITES = []
for s in sites_all:
    s = copy.deepcopy(s)
    if s['id'] in V2_GG:
        for kk in ['kmOpen','painAltOpen','skinAltOpen','internalOpen']:
            s[kk] = V2_GG[s['id']][kk]
    else:
        rc = wonju_comp[s['id']]
        s['kmOpen'] = rc['km']['open']; s['painAltOpen'] = rc['pain_alt']['open']
        s['skinAltOpen'] = rc['skin_alt']['open']; s['internalOpen'] = rc['internal']['open']
    SITES.append(s)

# ---- v3 가정 계수 (모두 가정값, UI에 가정으로 표기) ----
W_COMP = {'km': 1.0, 'km_hosp': 1.6, 'pain_spec': 0.45, 'pain_hosp': 0.8, 'pain_kw': 0.30, 'pain_est': 0.30,
          'skin_spec': 0.50, 'skin_plastic': 0.35, 'skin_kw': 0.35, 'skin_est': 0.35}
GAP_EXP = 0.15          # 2SFCA 공급공백 지수 탄력성
SPEND_PRICE = 0.12      # 결제력 → 피로·피부 객단가
ELDER_CHURN = 0.30      # 65세+ 비율 편차 → 통증 이탈률
GROWTH_RAMP = 0.004     # 성장지수 편차 → 램프업 속도

def clamp(x, a, b): return max(a, min(b, x))

elder_mean = sum(v3['demo'][s['id']]['elderly'] for s in SITES) / len(SITES)
growth_mean = sum(v3['demo'][s['id']]['growthIndex'] for s in SITES) / len(SITES)
spend_mean = sum(v3['demo'][s['id']]['spendingIndex'] for s in SITES) / len(SITES)

def comp_pressure(site_id):
    c = v3['competition'][site_id]
    pain = skin = 0.0
    for it in c['list']:
        dec = math.exp(-it['distM'] / 800.0)
        cat = it['cat']
        if cat in ('km', 'km_hosp'):
            pain += W_COMP[cat] * dec; skin += W_COMP[cat] * dec
        elif cat in ('pain_spec', 'pain_hosp', 'pain_kw'):
            pain += W_COMP[cat] * dec
        elif cat in ('skin_spec', 'skin_plastic', 'skin_kw'):
            skin += W_COMP[cat] * dec
    # 미분류 일반의원 추정분: 평균거리 감쇠 0.57(v2와 동일 가정)
    pain += c['painEstFromUnclassified'] * W_COMP['pain_est'] * 0.57
    skin += c['skinEstFromUnclassified'] * W_COMP['skin_est'] * 0.57
    return pain, skin

def v3_factors(site):
    sid = site['id']
    dm = v3['demo'][sid]; sf = v3['sfca'][sid]
    gap = sf['gapIndex']
    spend = dm['spendingIndex']
    elder = dm['elderly']
    office_ratio = site['daytimeOfficePop'] / max(1.0, site['dongPop'])
    growth = dm['growthIndex']
    return {
        'gap': gap,
        'gapMult': clamp(gap ** GAP_EXP, 0.90, 1.12),
        'spend': spend,
        'priceMultNon급여': clamp(1 + SPEND_PRICE * (spend - spend_mean) / 50.0, 0.90, 1.12),
        'skinDemandMult': clamp(1 + 0.10 * (spend - spend_mean) / 50.0, 0.92, 1.10),
        'elderly': elder,
        'painChurnDelta': -ELDER_CHURN * (elder - elder_mean) / 100.0,
        'officeRatio': office_ratio,
        'growth': growth,
        'rampSlope': 0.065 * clamp(1 + GROWTH_RAMP * (growth - growth_mean) * 10, 0.85, 1.15),
    }

def simulate_v3(site, design, crisis=None, field=None):
    """v2 실전 보정 구조를 유지하면서 v3 요인을 반영. field: 현장 체크리스트 보정(기본 None=기본값)."""
    crisis = crisis or {}
    f = v3_factors(site)
    shares = {"pain": design["painShare"], "fatigue": design["fatigueShare"], "skin": design["skinShare"]}
    marketing = design["marketing"] * crisis.get("marketingMult", 1.0)
    capex = design["capex"]; loan_ratio = design.get("loanRatio", 0.6)
    staff = min(design["staff"], crisis["staffCap"]) if "staffCap" in crisis else design["staff"]
    salary = design["salary"] * crisis.get("salaryMult", 1.0)
    other_fixed = design["otherFixed"]
    rent = site["rent"] * crisis.get("rentMult", 1.0)
    deposit = site["deposit"]
    beds = design["beds"]; exam_rooms = design["examRooms"]
    work_days = 25.0 * crisis.get("daysMult", 1.0)
    var_rate = 0.21 + crisis.get("varAdd", 0.0)

    bus = min(1.0, 0.7 + 0.1 * site["busStops300m"])
    fl = ns['FLOOR_COEF'].get(min(4, max(1, site["floor"])), 0.65)
    blk = ns['BLOCK_COEF'].get(site["block"], 1.0)
    sc = ns['slope_coef'](site["avgSlopePct"])
    field_mult = (field or {}).get('accessMult', 1.0)
    a_raw = ((0.45 + 0.55 * math.exp(-site["stationDistM"]/600.0)) * bus * fl * blk
             * (1.0 + min(0.15, site["frontageM"]*0.012)) * (1.0 + min(0.08, site["parking"]*0.01))
             * crisis.get("accessMult", 1.0) * field_mult)
    LS = ns['LOC_SENS']
    a_acc = {"pain": (a_raw * sc) ** LS["pain"], "fatigue": (a_raw * (0.5 + 0.5 * sc)) ** LS["fatigue"], "skin": (a_raw * (0.5 + 0.5 * sc)) ** LS["skin"]}

    pain_press, skin_press = comp_pressure(site['id'])
    if crisis.get("extraComp"):
        for dm_, sc_e in crisis["extraComp"]:
            pain_press += sc_e * math.exp(-dm_/800.0); skin_press += sc_e * math.exp(-dm_/800.0)
    km_press = sum(c["scale"] * math.exp(-c["distM"]/800.0) for c in site["competitors"])
    c_comp = {"pain": 1.0 / (1.0 + pain_press), "fatigue": 1.0 / (1.0 + km_press + site["internalOpen"] * 0.15 * 0.57), "skin": 1.0 / (1.0 + skin_press)}

    eff_pop = {
        "pain": site["p1km"] + site["dailyRidership"] * 0.25 + site["daytimeOfficePop"] * 0.15,
        "fatigue": site["p1km"] + site["dailyRidership"] * 0.35 + site["daytimeOfficePop"] * 0.55,
        "skin": site["p1km"] + site["dailyRidership"] * 0.30 + site["daytimeOfficePop"] * 0.30,
    }
    price = dict(ns['PRICE'])
    price['fatigue'] *= f['priceMultNon급여']; price['skin'] *= f['priceMultNon급여']
    churn = dict(ns['CHURN']); churn['pain'] = clamp(churn['pain'] + f['painChurnDelta'], 0.25, 0.45)

    m_mkt = 1.0 + 0.25 * math.log(1.0 + marketing / 30.0)
    interest = (capex * loan_ratio) * 0.05 / 12.0
    cash = ns['INITIAL_CASH'] - capex * (1.0 - loan_ratio) - deposit
    active = {"pain": 0.0, "fatigue": 0.0, "skin": 0.0}
    rev_q = [0.0, 0.0]; depl = None; bep = None
    last_new_day = 0.0; last_rev = 0.0
    base_cash = cash
    for t in range(1, ns['MONTHS'] + 1):
        ramp = min(1.0, 0.35 + f['rampSlope'] * t)
        n_new = {}
        for ff in ("pain", "fatigue", "skin"):
            dm_mult = f['skinDemandMult'] if ff == 'skin' else 1.0
            n_new[ff] = (eff_pop[ff] * site["sTarget"][ff] * ns['R_NEW'][ff] * a_acc[ff] * c_comp[ff]
                         * m_mkt * ramp * (0.5 + shares[ff]) * f['gapMult'] * dm_mult
                         * crisis.get("newMult", 1.0) * crisis.get(f"newMult_{ff}", 1.0))
        cross_in = {"pain": 0.0, "fatigue": 0.0, "skin": 0.0}
        for src_, dst, rt in ns['CROSS']:
            cross_in[dst] += active[src_] * rt
        active = {ff: active[ff] * (1.0 - min(0.95, churn[ff] + crisis.get("churnAdd", 0.0))) + n_new[ff] + cross_in[ff] for ff in ("pain", "fatigue", "skin")}
        bed_avail = beds * work_days * 9.0 * 60.0 * 0.75
        req_min = sum(active[ff] * ns['VISITS'][ff] * ns['TREAT_MIN'][ff] for ff in ("pain", "fatigue", "skin"))
        tot_vis = sum(active[ff] * ns['VISITS'][ff] for ff in ("pain", "fatigue", "skin"))
        w_treat = (req_min / tot_vis) if tot_vis > 1e-6 else 33.0
        peak_arr = (tot_vis / max(1.0, work_days * 9.0)) * 1.6
        cong = 1.06
        w_desk = ns['erlang_c'](peak_arr, staff, 7.0 * cong)
        w_exam = ns['erlang_c'](peak_arr, exam_rooms, (shares["pain"]*3.5 + shares["fatigue"]*9.0 + shares["skin"]*7.0) * cong)
        w_bed = ns['erlang_c'](peak_arr, beds, (w_treat + 4.0) * cong)
        churn_w = min(0.7, min(0.6, (w_desk*0.6 + w_exam + w_bed) * 0.008))
        bn = (min(1.0, bed_avail / req_min) if req_min > 1e-6 else 1.0) * (1.0 - churn_w)
        rev = sum(active[ff] * price[ff] * crisis.get(f"priceMult_{ff}", 1.0) for ff in ("pain", "fatigue", "skin")) * bn
        fixed = rent + staff * salary + marketing + other_fixed
        cf = (rev * 0.4 + rev_q[-1] * 0.3 + rev_q[-2] * 0.3) - rev * var_rate - fixed - interest
        rev_q.append(rev)
        if t == 12 and crisis.get("equipBreak", 0) > 0: cf -= crisis["equipBreak"]
        cash += cf
        if cash < 0 and depl is None: depl = t
        if t == ns['MONTHS']:
            last_new_day = sum(n_new.values()) / max(1.0, work_days); last_rev = rev
    r_be = (rent + staff * salary + marketing + other_fixed) / max(0.05, 1.0 - var_rate)
    w_p = sum(shares[ff] * price[ff] for ff in ("pain", "fatigue", "skin"))
    req_new_d = (r_be / w_p) * 0.4 / max(1.0, work_days)
    return {"finalCash": round(cash, 1), "depl": depl, "margin": round(last_new_day / max(0.01, req_new_d), 2),
            "rentRatio": round(rent / last_rev, 3) if last_rev > 1e-6 else 1.0,
            "cComp": {k: round(v, 3) for k, v in c_comp.items()}, "factors": f}

# ---- AHP 기본 점수 (현장 체크리스트 기본값 포함) ----
# 신승우 외(2012)는 시장요인(접근성·경쟁환경) > 생산요인(점유비용·물리적 특성) 순이라고 보고. 세부 가중치 원문은 확인하지 못해 아래 가중치는 가정.
AHP_W = {'market': 0.40, 'access': 0.30, 'physical': 0.15, 'cost': 0.15}
FIELD_DEFAULT = {'flowCharacter': 3, 'flowTime': 3, 'flowDirection': 3, 'flowPersistence': 3, 'visibility': 3,
                 'parking': 'mixed', 'elevator': True, 'barrierFree': True, 'pharmacy': True, 'sameFieldInBuilding': False}

def norm(v, lo, hi): return clamp((v - lo) / (hi - lo), 0, 1)

def ahp_default(site, res):
    sid = site['id']
    gap = v3['sfca'][sid]['gapIndex']
    dm = v3['demo'][sid]
    market = 0.5 * norm(gap, 0.7, 2.3) + 0.3 * norm(dm['spendingIndex'], 0, 100) + 0.2 * norm(dm['growthIndex'], 0, 100)
    access = 0.4 * math.exp(-site['stationDistM'] / 600) + 0.3 * ns['slope_coef'](site['avgSlopePct']) + 0.3 * (FIELD_DEFAULT['flowCharacter'] + FIELD_DEFAULT['flowTime'] + FIELD_DEFAULT['flowDirection'] + FIELD_DEFAULT['flowPersistence']) / 20
    physical = 0.5 * FIELD_DEFAULT['visibility'] / 5 + 0.3 * 0.6 + 0.2 * 1.0
    cost = 1 - norm(res['rentRatio'], 0.08, 0.50)
    score = 100 * (AHP_W['market'] * market + AHP_W['access'] * access + AHP_W['physical'] * physical + AHP_W['cost'] * cost)
    return round(score, 1), {'market': round(market * 100, 1), 'access': round(access * 100, 1), 'physical': round(physical * 100, 1), 'cost': round(cost * 100, 1)}

results = {'version': 'v3', 'sites': []}
summary = {'gyeonggi': [], 'wonju': []}
for s in SITES:
    sid = s['id']
    v2 = simulate_v2(s, opt_d, True)
    v2_surv = sum(1 for c in CRISES if simulate_v2(s, opt_d, True, c)["finalCash"] > 0)
    b = simulate_v3(s, opt_d)
    surv = sum(1 for c in CRISES if simulate_v3(s, opt_d, c)["finalCash"] > 0)
    ahp, ahp_parts = ahp_default(s, b)
    row = {
        'id': sid, 'region': s['region'], 'name': s['name'],
        'v2': {'survived': v2_surv, 'finalCash': v2['finalCash'], 'margin': v2['margin']},
        'v3': {'survived': surv, 'finalCash': b['finalCash'], 'margin': b['margin'], 'rentRatio': b['rentRatio'], 'depletionMonth': b['depl'], 'cComp': b['cComp']},
        'competition': {k: v for k, v in v3['competition'][sid].items()},
        'sfca': v3['sfca'][sid], 'demo': v3['demo'][sid], 'factors': b['factors'],
        'ahpDefault': ahp, 'ahpParts': ahp_parts,
    }
    results['sites'].append(row)
    summary[s['region']].append(row)

for reg in summary:
    summary[reg].sort(key=lambda r: (r['v3']['survived'], r['v3']['finalCash']), reverse=True)
    print(f"\n=== {reg} v3 ===")
    v2rank = sorted(summary[reg], key=lambda r: (r['v2']['survived'], r['v2']['finalCash']), reverse=True)
    for i, r in enumerate(summary[reg], 1):
        j = [x['id'] for x in v2rank].index(r['id']) + 1
        print(f"{i}. {r['name']:9s} (v2 {j}위) | v2 생존 {r['v2']['survived']:2d}/20 {r['v2']['finalCash']:9.1f} → v3 생존 {r['v3']['survived']:2d}/20 {r['v3']['finalCash']:9.1f} | 여유 {r['v3']['margin']:.2f} | C_pain {r['v3']['cComp']['pain']} C_skin {r['v3']['cComp']['skin']} | gap {r['sfca']['gapIndex']:.2f} | AHP {r['ahpDefault']}")

results['summary'] = {reg: [r['id'] for r in rows] for reg, rows in summary.items()}
results['assumptions'] = {'compWeights': W_COMP, 'gapExp': GAP_EXP, 'spendPrice': SPEND_PRICE, 'elderChurn': ELDER_CHURN, 'growthRamp': GROWTH_RAMP, 'ahpWeights': AHP_W, 'sfca': v3['sfcaParams'], 'pool': v3['pool'], 'dupRemoved': v3['dupRemoved']}
results['demandPoints'] = v3['demandPoints']
json.dump(results, open(f'{BASE}/sim_results.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump(results, open(f'{BASE}/web/src/v3data.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('\nwrote sim_results.json & web/src/v3data.json')
