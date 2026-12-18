import type { CSSProperties } from "react";
import { BuildingMap, type MapCompetitor } from "./BuildingMap";
import { BUILDINGS, naverMapCoordUrl, type BuildingV4, type LocChoice, type LocMetrics } from "../v4";
import { fmtManwon } from "../engine";

export interface BuildingEval { b: BuildingV4; cash: number; survived: number }

const muted: CSSProperties = { color: "#6E6E73" };

export function BuildingPanel({
  siteId,
  siteName,
  station,
  hub,
  choice,
  metrics,
  evals,
  competitors,
  pinNote,
  cash,
  survived,
  bepMonth,
  ahp,
  aAccess,
  cComp,
  onChooseBuilding,
  onReset,
  onPickPin,
}: {
  siteId: string;
  siteName: string;
  station: string;
  hub: { lat: number; lng: number };
  choice: LocChoice;
  metrics: LocMetrics;
  evals: BuildingEval[];
  competitors: MapCompetitor[];
  pinNote: string | null;
  cash: number;
  survived: number;
  bepMonth: number | null;
  ahp: number;
  aAccess: number;
  cComp: { pain: number; skin: number };
  onChooseBuilding: (id: string) => void;
  onReset: () => void;
  onPickPin: (lat: number, lng: number) => void;
}) {
  const list = BUILDINGS[siteId];
  const selB = choice.kind === "building" ? list.find((b) => b.id === choice.buildingId) ?? null : null;
  const same = metrics.same;
  const title = selB ? selB.buildingName : same.matched && same.buildingName ? same.buildingName + " 부근" : "직접 지정한 위치";
  const addr = selB ? selB.roadAddress : same.roadAddress ?? "좌표 " + metrics.lat.toFixed(5) + ", " + metrics.lng.toFixed(5);
  const best = Math.max(...evals.map((e) => e.cash));
  const worst = Math.min(...evals.map((e) => e.cash));

  const stat = (l: string, v: string) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "7px 0", borderTop: "1px solid rgba(0,0,0,0.06)", fontSize: "0.86rem" }}>
      <span style={muted}>{l}</span>
      <span className="apple-num" style={{ fontWeight: 600, textAlign: "right" }}>{v}</span>
    </div>
  );

  return (
    <section className="apple-card" style={{ padding: "20px 22px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>{siteName} · 실제 건물 위치</h2>
        <div style={{ fontSize: "0.76rem", color: "#86868B", marginTop: 2 }}>
          건물을 고르거나 지도를 눌러 위치를 찍으면 경쟁·거리·경사·수익이 바로 다시 계산됩니다.
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        {evals.map((e, i) => {
          const act = choice.kind === "building" && choice.buildingId === e.b.id;
          return (
            <button
              key={e.b.id}
              type="button"
              className="apple-press"
              onClick={() => onChooseBuilding(e.b.id)}
              style={{
                display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, textAlign: "left",
                padding: "11px 10px", margin: "0 -10px", borderRadius: 12, border: "none", cursor: "pointer",
                borderTop: "1px solid rgba(0,0,0,0.06)", background: act ? "rgba(0,113,227,0.08)" : "transparent",
              }}
            >
              <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                <span style={{ fontWeight: 600, fontSize: "0.92rem", color: act ? "#0071E3" : "#1D1D1F" }}>
                  {String.fromCharCode(65 + i)} · {e.b.buildingName}{e.b.isDefault ? " · 기본" : ""}
                </span>
                <span style={{ fontSize: "0.76rem", color: "#86868B" }}>
                  {e.b.roleLabel} · {e.b.roadAddress.replace(/^.*?(시|군)\s+/, "")} · {e.b.hasSameBuildingKm ? "같은 건물 한의원 " + e.b.sameBuildingKm + "곳" : "같은 건물 한의원 없음"}
                </span>
              </span>
              <span className="apple-num" style={{ fontSize: "0.84rem", textAlign: "right", whiteSpace: "nowrap", color: "#1D1D1F" }}>
                <b>{fmtManwon(e.cash)}</b>
                <span style={{ display: "block", fontSize: "0.74rem", color: "#86868B" }}>생존 {e.survived}/20</span>
              </span>
            </button>
          );
        })}
      </div>
      {evals.length > 1 && (
        <div style={{ fontSize: "0.78rem", color: "#6E6E73" }}>
          같은 후보지 안 건물 간 36개월 누적현금 차이 <b className="apple-num" style={{ color: "#1D1D1F" }}>{fmtManwon(best - worst)}</b>
        </div>
      )}

      <BuildingMap
        hub={hub}
        hubLabel={station + " · 기준점"}
        buildings={list}
        selectedBuildingId={selB ? selB.id : null}
        pin={choice.kind === "pin" ? { lat: choice.lat, lng: choice.lng } : null}
        competitors={competitors}
        onPickBuilding={onChooseBuilding}
        onPickPin={onPickPin}
      />
      <div style={{ fontSize: "0.74rem", color: "#86868B", marginTop: -6 }}>
        ■ 기준점(기존 동·역 중심) · A·B·C 실제 건물 후보 · <span style={{ color: "#FF3B30" }}>●</span> 한의원·한방병원 · ● 통증·피부 경쟁 · 파란 원 = 선택 위치 반경 1km. 지도를 누르면 그 위치로 계산합니다.
      </div>
      {pinNote && <div style={{ fontSize: "0.8rem", color: "#FF9500" }}>{pinNote}</div>}

      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
          <div style={{ fontWeight: 700, fontSize: "1rem" }}>{choice.kind === "pin" ? "핀 · " : ""}{title}</div>
          {choice.kind === "pin" && (
            <button type="button" className="apple-press" onClick={onReset} style={{ border: "none", background: "transparent", color: "#0071E3", fontSize: "0.82rem", fontWeight: 600, cursor: "pointer" }}>기본 건물로</button>
          )}
        </div>
        <div style={{ fontSize: "0.8rem", color: "#6E6E73" }}>{addr}</div>
        {same.matched && same.km > 0 && (
          <div style={{ marginTop: 8, fontSize: "0.84rem", color: "#FF3B30", fontWeight: 600 }}>
            같은 건물에 한의원 {same.km}곳이 이미 있습니다 · 동일 건물 경쟁 페널티 ×{metrics.buildingEffect.toFixed(2)}
          </div>
        )}
        {same.matched && same.km === 0 && same.synergy >= 2 && (
          <div style={{ marginTop: 8, fontSize: "0.84rem", color: "#0071E3", fontWeight: 600 }}>
            한의원 없이 타과 {same.synergy}곳이 모인 건물 · 메디컬 시너지 ×{metrics.buildingEffect.toFixed(2)}
          </div>
        )}
        {same.clinics && same.clinics.length > 0 && (
          <div style={{ marginTop: 6, fontSize: "0.78rem", color: "#6E6E73", lineHeight: 1.55 }}>
            같은 건물 입점: {same.clinics.map((c) => c.name + "(" + c.kind + ")").join(", ")}
          </div>
        )}
        {choice.kind === "pin" && same.matched && !same.clinics && (
          <div style={{ marginTop: 6, fontSize: "0.78rem", color: "#6E6E73" }}>
            핀에서 {same.matchDistM}m 안의 실제 의료기관 건물 기준 · 같은 건물 한의원 {same.km}곳 · 타과 {same.synergy}곳
          </div>
        )}
      </div>

      <div>
        {stat("36개월 누적현금 · 위기 생존", fmtManwon(cash) + " · " + survived + "/20")}
        {stat("BEP (월 흑자 지속 시작)", bepMonth ? bepMonth + "개월" : "36개월 내 없음")}
        {stat("반경 1km 한의원 (한방병원)", metrics.km + "곳 (" + metrics.kmHosp + ")")}
        {stat("반경 1km 통증 경쟁 (정형·신경·마취통증·재활·일반의)", metrics.painTotal + "곳")}
        {stat("반경 1km 피부 경쟁 (피부과·성형·미용 일반의)", metrics.skinTotal + "곳")}
        {stat("최근접 경쟁 한의원", metrics.nearestKmM === null ? "1km 내 없음" : metrics.nearestKmM + "m")}
        {stat("기준점까지 직선 · 도보 환산(×1.3)", metrics.straightToHubM + "m · " + metrics.walkToHubM + "m")}
        {stat("기준점→위치 경사 (Open-Meteo 표고)", metrics.slopePct === null ? "표고 조회 중" : metrics.slopePct.toFixed(1) + "%")}
        {stat("2SFCA 공급공백 지수", metrics.gapIndex.toFixed(2) + "배")}
        {stat("AHP 종합 점수", ahp.toFixed(1) + "점")}
        {stat("A_access · C_comp 통증 / 피부", aAccess.toFixed(3) + " · " + cComp.pain.toFixed(3) + " / " + cComp.skin.toFixed(3))}
      </div>

      <a
        href={naverMapCoordUrl(metrics.lat, metrics.lng, selB ? selB.roadAddress : addr)}
        target="_blank"
        rel="noreferrer"
        className="apple-press"
        style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 44, borderRadius: 12, background: "#0071E3", color: "#fff", fontWeight: 600, fontSize: "0.9rem", textDecoration: "none" }}
      >
        네이버 지도에서 이 위치 보기
      </a>
      <div style={{ fontSize: "0.72rem", color: "#86868B", lineHeight: 1.55 }}>
        건물·주소·좌표·입점 기관: 행정안전부 지방행정 인허가 의원·병원 개폐업 원본(조회일 2026-08-22)의 동일 도로명주소 묶음, 좌표는 원본 좌표. 건물명이 원본에 없으면 도로명주소로 표기. 약국은 원본에 없어 시너지 계산에서 제외. 도보 환산 ×1.3, 동일 건물 페널티·시너지 배수는 가정값.
      </div>
    </section>
  );
}
