// ============================================================
// v4 실제 건물 단위 입지 엔진
// - 건물 = 행정안전부 인허가 원본의 동일 도로명주소 클러스터 (v4/build_v4_data.py)
// - 임의 좌표(건물 선택·지도 핀)에서 반경 1km 경쟁, 최근접 한의원, 역/중심 거리·경사,
//   동일 건물 입점, 2SFCA 공급공백, 경쟁압력(painPress/skinPress)을 다시 계산한다.
// ============================================================
import raw from "./v4data.json";
import { V3_SITES, type FieldChecklist } from "./v3";
import type { Competitor, SiteData, V3Adjust } from "./engine";

export interface SameClinic { name: string; cat: string; kind: string }
export interface BuildingV4 {
  id: string;
  role: "hub" | "gap" | "apt";
  roleLabel: string;
  buildingName: string;
  hasBuildingName: boolean;
  roadAddress: string;
  lat: number;
  lng: number;
  sameBuildingClinics: SameClinic[];
  sameBuildingKm: number;
  hasSameBuildingKm: boolean;
  synergyCount: number;
  distToHubM: number;
  walkToHubM: number;
  elevationM: number;
  hubElevationM: number;
  slopePct: number;
  isDefault: boolean;
  radius1km: Record<string, unknown>;
}
interface V4File {
  hubs: Record<string, { lat: number; lng: number; elevationM: number }>;
  buildings: Record<string, BuildingV4[]>;
  cats: string[];
  points: number[][];   // delta 인코딩 [dlat, dlng, cat, buildingIdx] 좌표 1e5 정수
  clusters: number[][]; // [같은 건물 한의원 수, 같은 건물 타과 수]
  supply: number[][];   // delta [dlat, dlng, Rj*1e10]
  demand: number[][];
  sfca: { d0: number; beta: number; Amedian: number };
  pool: { skinShare: number; painShare: number };
  walkFactor: number;
}
const F = raw as unknown as V4File;
export const BUILDINGS: Record<string, BuildingV4[]> = F.buildings;
export const HUBS = F.hubs;
export const WALK_FACTOR = F.walkFactor;

function decode(rows: number[][]): number[][] {
  let a = 0, b = 0;
  return rows.map((r) => { a += r[0]; b += r[1]; return [a / 1e5, b / 1e5, ...r.slice(2)]; });
}
const POINTS = decode(F.points);   // [lat, lng, cat, bIdx]
const SUPPLY = decode(F.supply);   // [lat, lng, Rj*1e10]
const DEMAND = F.demand.map((d) => [d[0] / 1e5, d[1] / 1e5, d[2]]);
const CAT = F.cats;

export function havM(a: number, b: number, c: number, d: number): number {
  const R = 6371000, p1 = (a * Math.PI) / 180, p2 = (c * Math.PI) / 180;
  const dp = p2 - p1, dl = ((d - b) * Math.PI) / 180;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function defaultBuilding(siteId: string): BuildingV4 {
  const list = BUILDINGS[siteId];
  return list.find((b) => b.isDefault) ?? list[0];
}

export interface LocChoice {
  kind: "building" | "pin";
  buildingId?: string;
  lat: number;
  lng: number;
}

export interface SameBuildingInfo {
  matched: boolean;
  buildingName?: string;
  roadAddress?: string;
  km: number;
  synergy: number;
  clinics?: SameClinic[];
  matchDistM?: number;
}

export interface LocMetrics {
  lat: number;
  lng: number;
  km: number; kmHosp: number;
  painSpec: number; painHosp: number; painKw: number;
  skinSpec: number; skinPlastic: number; skinKw: number;
  generalUnclassified: number;
  painTotal: number; skinTotal: number;
  nearestKmM: number | null;
  kmCompetitors: Competitor[];
  painPress: number; skinPress: number;
  straightToHubM: number; walkToHubM: number;
  hubDistFromSiteM: number;
  slopePct: number | null;
  elevationM: number | null;
  same: SameBuildingInfo;
  gapIndex: number;
  gapMult: number;
  buildingEffect: number; // 동일 건물 경쟁 페널티 / 메디컬 시너지 배수
}

const W: Record<string, number> = { km: 1.0, km_hosp: 1.6, pain_spec: 0.45, pain_hosp: 0.8, pain_kw: 0.3, skin_spec: 0.5, skin_plastic: 0.35, skin_kw: 0.35 };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// 가정값: 같은 건물 한의원 1곳당 접근성 -7%, 한의원 없이 타과 2곳 이상이면 곳당 +1.5%(최대 +6%)
export const SAME_KM_PENALTY = 0.07;
export const SYNERGY_STEP = 0.015;
export const SYNERGY_MAX = 0.06;
export function buildingEffectOf(same: SameBuildingInfo): number {
  if (!same.matched) return 1;
  if (same.km > 0) return Math.max(0.8, 1 - SAME_KM_PENALTY * same.km);
  if (same.synergy >= 2) return 1 + Math.min(SYNERGY_MAX, SYNERGY_STEP * same.synergy);
  return 1;
}

function sfcaW(d: number): number {
  if (d > F.sfca.d0) return 0;
  return Math.exp(-0.5 * Math.pow(d / (F.sfca.d0 / 2), F.sfca.beta));
}

export function gapIndexAt(lat: number, lng: number): number {
  let A = 0;
  for (const s of SUPPLY) {
    const d = havM(lat, lng, s[0], s[1]);
    if (d <= F.sfca.d0) A += (s[2] / 1e10) * sfcaW(d);
  }
  return A > 0 ? F.sfca.Amedian / A : 3;
}
export function demandPopAt(lat: number, lng: number): number {
  let p = 0;
  for (const d of DEMAND) if (havM(lat, lng, d[0], d[1]) <= F.sfca.d0) p += d[2];
  return p;
}

const SAME_BUILDING_MATCH_M = 30;

function matchSameBuilding(siteId: string, lat: number, lng: number, choice: LocChoice): SameBuildingInfo {
  if (choice.kind === "building" && choice.buildingId) {
    const b = BUILDINGS[siteId].find((x) => x.id === choice.buildingId);
    if (b) return { matched: true, buildingName: b.buildingName, roadAddress: b.roadAddress, km: b.sameBuildingKm, synergy: b.synergyCount, clinics: b.sameBuildingClinics, matchDistM: 0 };
  }
  // 후보 건물 좌표와 먼저 대조
  for (const b of BUILDINGS[siteId]) {
    const d = havM(lat, lng, b.lat, b.lng);
    if (d <= SAME_BUILDING_MATCH_M) return { matched: true, buildingName: b.buildingName, roadAddress: b.roadAddress, km: b.sameBuildingKm, synergy: b.synergyCount, clinics: b.sameBuildingClinics, matchDistM: Math.round(d) };
  }
  let best = -1, bd = Infinity;
  for (const p of POINTS) {
    if (p[3] < 0) continue;
    const d = havM(lat, lng, p[0], p[1]);
    if (d < bd) { bd = d; best = p[3]; }
  }
  if (best >= 0 && bd <= SAME_BUILDING_MATCH_M) {
    const c = F.clusters[best];
    return { matched: true, km: c[0], synergy: c[1], matchDistM: Math.round(bd) };
  }
  return { matched: false, km: 0, synergy: 0 };
}

export function computeLoc(siteId: string, choice: LocChoice, pinElevationM?: number | null): LocMetrics {
  const { lat, lng } = choice;
  const hub = HUBS[siteId];
  const counts: Record<string, number> = {};
  let painPress = 0, skinPress = 0, genUn = 0;
  let nearest: number | null = null;
  const kmCompetitors: Competitor[] = [];
  for (const p of POINTS) {
    const d = havM(lat, lng, p[0], p[1]);
    if (d > 1000) continue;
    const cat = CAT[p[2]];
    counts[cat] = (counts[cat] ?? 0) + 1;
    const dec = Math.exp(-d / 800);
    if (cat === "km" || cat === "km_hosp") {
      painPress += W[cat] * dec; skinPress += W[cat] * dec;
      kmCompetitors.push({ name: cat === "km" ? "한의원" : "한방병원", distM: Math.round(d), scale: cat === "km" ? 1.0 : 1.6 });
      if (nearest === null || d < nearest) nearest = d;
    } else if (cat === "pain_spec" || cat === "pain_hosp" || cat === "pain_kw") painPress += W[cat] * dec;
    else if (cat === "skin_spec" || cat === "skin_plastic" || cat === "skin_kw") skinPress += W[cat] * dec;
    else if (cat === "general") genUn++;
  }
  painPress += genUn * F.pool.painShare * 0.3 * 0.57;
  skinPress += genUn * F.pool.skinShare * 0.35 * 0.57;

  const straight = havM(hub.lat, hub.lng, lat, lng);
  let elevationM: number | null = null;
  if (choice.kind === "building" && choice.buildingId) {
    elevationM = BUILDINGS[siteId].find((x) => x.id === choice.buildingId)?.elevationM ?? null;
  } else if (pinElevationM !== undefined && pinElevationM !== null) elevationM = pinElevationM;
  const slopePct = elevationM === null ? null : straight >= 30 ? Math.round((Math.abs(elevationM - hub.elevationM) / straight) * 10000) / 100 : 0;

  const same = matchSameBuilding(siteId, lat, lng, choice);
  const gap = gapIndexAt(lat, lng);
  const g = (k: string) => counts[k] ?? 0;
  return {
    lat, lng,
    km: g("km"), kmHosp: g("km_hosp"),
    painSpec: g("pain_spec"), painHosp: g("pain_hosp"), painKw: g("pain_kw"),
    skinSpec: g("skin_spec"), skinPlastic: g("skin_plastic"), skinKw: g("skin_kw"),
    generalUnclassified: genUn,
    painTotal: Math.round((g("pain_spec") + g("pain_hosp") + g("pain_kw") + genUn * F.pool.painShare) * 10) / 10,
    skinTotal: Math.round((g("skin_spec") + g("skin_plastic") + g("skin_kw") + genUn * F.pool.skinShare) * 10) / 10,
    nearestKmM: nearest === null ? null : Math.round(nearest),
    kmCompetitors,
    painPress, skinPress,
    straightToHubM: Math.round(straight),
    walkToHubM: Math.round(straight * WALK_FACTOR),
    hubDistFromSiteM: Math.round(straight),
    slopePct, elevationM,
    same,
    gapIndex: gap,
    gapMult: clamp(Math.pow(gap, 0.15), 0.9, 1.12),
    buildingEffect: buildingEffectOf(same),
  };
}

/** 위치 지표를 기존 후보지 데이터에 덮어쓴 유효 SiteData */
export function applyLocToSite(site: SiteData, m: LocMetrics): SiteData {
  return {
    ...site,
    lat: m.lat,
    lng: m.lng,
    stationDistM: m.walkToHubM,
    avgSlopePct: m.slopePct ?? site.avgSlopePct,
    elevationM: m.elevationM ?? site.elevationM,
    competitors: m.kmCompetitors,
  };
}

/** 위치 기준 v3 보정값 (경쟁압력·공급공백·건물효과) */
export function v4Adjust(siteId: string, m: LocMetrics, field: FieldChecklist, baseAccessMult: number): V3Adjust {
  const f = V3_SITES[siteId].factors;
  void field;
  return {
    painPress: m.painPress,
    skinPress: m.skinPress,
    gapMult: m.gapMult,
    priceMultNon급여: f.priceMultNon급여,
    skinDemandMult: f.skinDemandMult,
    painChurn: clamp(0.35 + f.painChurnDelta, 0.25, 0.45),
    rampSlope: f.rampSlope,
    accessMult: baseAccessMult * m.buildingEffect,
  };
}

export function naverMapCoordUrl(lat: number, lng: number, name: string): string {
  return "https://map.naver.com/p/search/" + encodeURIComponent(name) + "?c=" + lng.toFixed(6) + "," + lat.toFixed(6) + ",18,0,0,0,dh";
}
