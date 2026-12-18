// ============================================================
// v3 정밀 지수: 교차경쟁(일반의·병원급 포함) · 2SFCA 공급공백 · 주민특성 4지표 · 현장 체크리스트 · AHP
// 데이터는 sim_engine_v3.py가 생성한 v3data.json (실측/추정 구분은 각 필드 설명 참조)
// ============================================================
import raw from "./v3data.json";
import type { SiteData, V3Adjust } from "./engine";

export interface CompItem { name: string; cat: string; distM: number; coordSrc: string }
export interface CompetitionV3 {
  km: number; kmHosp: number;
  painSpec: number; painHosp: number; painKw: number; painEstFromUnclassified: number; painTotal: number;
  skinSpec: number; skinPlastic: number; skinKw: number; skinEstFromUnclassified: number; skinTotal: number;
  generalTotal: number; generalUnclassified: number; hospUnclassified: number; imputedCoordCount: number;
  names: Record<string, string[]>;
  generalUnclassifiedNames: string[];
  list: CompItem[];
}
export interface SiteV3 {
  id: string; region: "gyeonggi" | "wonju"; name: string;
  v2: { survived: number; finalCash: number; margin: number };
  v3: { survived: number; finalCash: number; margin: number; rentRatio: number; depletionMonth: number | null; cComp: { pain: number; fatigue: number; skin: number } };
  competition: CompetitionV3;
  sfca: { A: number; supplyPoints: number; demandPopInD0: number; gapIndex: number; Aper100k: number };
  demo: { elderly: number; elderlySrc: string; pop3y: number | null; pop3yNote?: string; price: number; priceDong: string; pipeline: number; pipelineNote: string; spendingIndex: number; growthIndex: number };
  factors: { gap: number; gapMult: number; spend: number; priceMultNon급여: number; skinDemandMult: number; elderly: number; painChurnDelta: number; officeRatio: number; growth: number; rampSlope: number };
  ahpDefault: number;
}
interface V3File {
  sites: SiteV3[];
  assumptions: { pool: { general: number; skinKw: number; painKw: number; skinShare: number; painShare: number }; sfca: { d0: number; beta: number; Amedian: number }; dupRemoved: number };
}
const file = raw as unknown as V3File;
export const V3_SITES: Record<string, SiteV3> = Object.fromEntries(file.sites.map((s) => [s.id, s]));
export const V3_POOL = file.assumptions.pool;
export const V3_SFCA = file.assumptions.sfca;

// ---- 현장 체크리스트 (오픈닥터식) ----
export type ParkingType = "self" | "mechanical" | "none";
export interface FieldChecklist {
  flowCharacter: number;   // 유동 성격 (1~5)
  flowTime: number;        // 시간대 적합 (1~5)
  flowDirection: number;   // 동선 방향 (1~5)
  flowPersistence: number; // 지속성 (1~5)
  visibility: number;      // 야간 간판 시인성 (1~5)
  parking: ParkingType;
  elevator: boolean;
  barrierFree: boolean;
  pharmacy: boolean;
  sameFieldInBuilding: boolean; // 같은 건물 내 정형외과·피부과 등 동일 수요 진료과
}
export const DEFAULT_FIELD: FieldChecklist = {
  flowCharacter: 3, flowTime: 3, flowDirection: 3, flowPersistence: 3, visibility: 3,
  parking: "mechanical", elevator: true, barrierFree: true, pharmacy: true, sameFieldInBuilding: false,
};

const PARK_ACCESS: Record<ParkingType, number> = { self: 1.04, mechanical: 1.0, none: 0.92 };
const PARK_SCORE: Record<ParkingType, number> = { self: 1.0, mechanical: 0.6, none: 0.15 };

/** 현장 체크리스트 → 접근성(A_access) 배수. 기본값(모두 3점, 기계식, 승강기 있음)이면 1.0 */
export function fieldAccessMult(f: FieldChecklist): number {
  const flow = (f.flowCharacter + f.flowTime + f.flowDirection + f.flowPersistence) / 4; // 1~5
  const m =
    (1 + 0.03 * (flow - 3)) *
    (1 + 0.025 * (f.visibility - 3)) *
    PARK_ACCESS[f.parking] *
    (f.elevator ? 1 : 0.94) *
    (f.barrierFree ? 1 : 0.97) *
    (f.pharmacy ? 1 : 0.98) *
    (f.sameFieldInBuilding ? 0.96 : 1);
  return Math.max(0.7, Math.min(1.25, m));
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function v3Adjust(siteId: string, field: FieldChecklist = DEFAULT_FIELD): V3Adjust {
  const s = V3_SITES[siteId];
  const f = s.factors;
  return {
    painPress: painPressOf(s),
    skinPress: skinPressOf(s),
    gapMult: f.gapMult,
    priceMultNon급여: f.priceMultNon급여,
    skinDemandMult: f.skinDemandMult,
    painChurn: clamp(0.35 + f.painChurnDelta, 0.25, 0.45),
    rampSlope: f.rampSlope,
    accessMult: fieldAccessMult(field),
  };
}

// 경쟁 압력은 파이썬과 같은 식으로 목록에서 다시 계산 (검증 가능하도록)
const W: Record<string, number> = { km: 1.0, km_hosp: 1.6, pain_spec: 0.45, pain_hosp: 0.8, pain_kw: 0.3, skin_spec: 0.5, skin_plastic: 0.35, skin_kw: 0.35 };
function painPressOf(s: SiteV3): number {
  let p = 0;
  for (const it of s.competition.list) {
    const dec = Math.exp(-it.distM / 800);
    if (it.cat === "km" || it.cat === "km_hosp") p += W[it.cat] * dec;
    else if (it.cat === "pain_spec" || it.cat === "pain_hosp" || it.cat === "pain_kw") p += W[it.cat] * dec;
  }
  return p + s.competition.painEstFromUnclassified * 0.3 * 0.57;
}
function skinPressOf(s: SiteV3): number {
  let p = 0;
  for (const it of s.competition.list) {
    const dec = Math.exp(-it.distM / 800);
    if (it.cat === "km" || it.cat === "km_hosp") p += W[it.cat] * dec;
    else if (it.cat === "skin_spec" || it.cat === "skin_plastic" || it.cat === "skin_kw") p += W[it.cat] * dec;
  }
  return p + s.competition.skinEstFromUnclassified * 0.35 * 0.57;
}

// ---- AHP 종합 입지 점수 (100점) ----
// 신승우 외(2012, 부동산연구 22권 2호): 시장요인(접근성·경쟁환경)이 생산요인(점유비용·물리적 특성)보다 중요.
// 세부 가중치 원문은 확인하지 못해 아래 가중치는 그 순서를 따른 가정값. 오픈닥터 4대 기준(유동성·가시성·접근성·임대료)을 하위 항목에 배치.
export const AHP_W = { market: 0.4, access: 0.3, physical: 0.15, cost: 0.15 };
const norm = (v: number, lo: number, hi: number) => clamp((v - lo) / (hi - lo), 0, 1);
function slopeCoef(p: number) { return p < 2 ? 1 : p < 4.5 ? 0.93 : 0.82; }

export interface AhpResult { total: number; market: number; access: number; physical: number; cost: number }
export function ahpScore(site: SiteData, field: FieldChecklist, rentRatio: number, gapOverride?: number): AhpResult {
  const v = V3_SITES[site.id];
  const market = 0.5 * norm(gapOverride ?? v.sfca.gapIndex, 0.7, 2.3) + 0.3 * norm(v.demo.spendingIndex, 0, 100) + 0.2 * norm(v.demo.growthIndex, 0, 100);
  const flow = (field.flowCharacter + field.flowTime + field.flowDirection + field.flowPersistence) / 20;
  const access = 0.4 * Math.exp(-site.stationDistM / 600) + 0.3 * slopeCoef(site.avgSlopePct) + 0.3 * flow;
  const physical =
    0.45 * (field.visibility / 5) +
    0.3 * PARK_SCORE[field.parking] +
    0.15 * (field.elevator ? 1 : 0.3) +
    0.1 * (field.barrierFree ? 1 : 0.4);
  const synergy = (field.pharmacy ? 0.05 : 0) - (field.sameFieldInBuilding ? 0.08 : 0);
  const cost = 1 - norm(rentRatio, 0.08, 0.5);
  const total = 100 * clamp(AHP_W.market * market + AHP_W.access * access + AHP_W.physical * physical + AHP_W.cost * cost + synergy * 0.5, 0, 1);
  return { total: Math.round(total * 10) / 10, market: Math.round(market * 100), access: Math.round(access * 100), physical: Math.round(physical * 100), cost: Math.round(cost * 100) };
}

export function daytimeLabel(ratio: number): string {
  if (ratio >= 1.0) return "업무지구형 (주간 직장인 우세)";
  if (ratio >= 0.35) return "혼합형 (주거 + 업무)";
  return "주거형 (거주·맞벌이 중심)";
}
