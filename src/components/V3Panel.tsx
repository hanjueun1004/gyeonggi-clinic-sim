import { useState, type CSSProperties } from "react";
import { AppleSegmented, AppleSlider, AppleToggle } from "./AppleControls";
import {
  DEFAULT_FIELD,
  V3_POOL,
  V3_SITES,
  ahpScore,
  daytimeLabel,
  fieldAccessMult,
  type FieldChecklist,
  type ParkingType,
} from "../v3";
import { fmtManwon, type SiteData } from "../engine";

const row: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12, fontSize: "0.86rem", padding: "7px 0", borderTop: "1px solid rgba(0,0,0,0.06)" };
const label: CSSProperties = { color: "#6E6E73" };
const val: CSSProperties = { fontWeight: 600, textAlign: "right" };
const tag = (kind: "실측" | "추정" | "가정") => (
  <span style={{ fontSize: "0.7rem", color: kind === "실측" ? "#1D1D1F" : "#86868B", border: "1px solid rgba(0,0,0,0.12)", borderRadius: 6, padding: "1px 5px", marginLeft: 6, fontWeight: 500 }}>{kind}</span>
);

function Bar({ label: l, value, max = 100, text }: { label: string; value: number; max?: number; text: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div style={{ padding: "8px 0", borderTop: "1px solid rgba(0,0,0,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem", marginBottom: 6 }}>
        <span style={{ color: "#6E6E73" }}>{l}</span>
        <span className="apple-num" style={{ fontWeight: 600 }}>{text}</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: "#E8E8ED", overflow: "hidden" }}>
        <div style={{ width: pct + "%", height: "100%", background: "#0071E3", borderRadius: 3, transition: "width 320ms cubic-bezier(0.2, 0.8, 0.2, 1)" }} />
      </div>
    </div>
  );
}

export function V3Panel({
  site,
  field,
  onField,
  rentRatio,
  finalCash,
  survived,
  bepMonth,
}: {
  site: SiteData;
  field: FieldChecklist;
  onField: (f: FieldChecklist) => void;
  rentRatio: number;
  finalCash: number;
  survived: number;
  bepMonth: number | null;
}) {
  const v = V3_SITES[site.id];
  const c = v.competition;
  const [openComp, setOpenComp] = useState(false);
  const [openField, setOpenField] = useState(true);
  const ahp = ahpScore(site, field, rentRatio);
  const set = <K extends keyof FieldChecklist>(k: K, x: FieldChecklist[K]) => onField({ ...field, [k]: x });
  const score5 = (k: "flowCharacter" | "flowTime" | "flowDirection" | "flowPersistence" | "visibility", l: string, sub?: string) => (
    <AppleSlider label={l} sub={sub} value={field[k]} min={1} max={5} step={1} display={field[k] + " / 5"} onChange={(x) => set(k, x)} />
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* 요약 지표 */}
      <section className="apple-card" style={{ padding: "20px 22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>{site.name} · v3 정밀 지수</h2>
          <span style={{ fontSize: "0.76rem", color: "#86868B" }}>현장 접근 배수 ×{fieldAccessMult(field).toFixed(2)}</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 14, marginTop: 14 }}>
          <div>
            <div style={{ fontSize: "0.76rem", color: "#86868B" }}>AHP 종합 입지</div>
            <div className="apple-num" style={{ fontSize: "1.5rem", fontWeight: 700 }}>{ahp.total.toFixed(1)}<span style={{ fontSize: "0.85rem", color: "#86868B", fontWeight: 500 }}> / 100</span></div>
          </div>
          <div>
            <div style={{ fontSize: "0.76rem", color: "#86868B" }}>2SFCA 공급공백</div>
            <div className="apple-num" style={{ fontSize: "1.5rem", fontWeight: 700 }}>{v.sfca.gapIndex.toFixed(2)}<span style={{ fontSize: "0.85rem", color: "#86868B", fontWeight: 500 }}> 배</span></div>
          </div>
          <div>
            <div style={{ fontSize: "0.76rem", color: "#86868B" }}>36개월 누적현금</div>
            <div className="apple-num" style={{ fontSize: "1.5rem", fontWeight: 700, color: finalCash >= 0 ? "#1D1D1F" : "#FF3B30" }}>{fmtManwon(finalCash)}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.76rem", color: "#86868B" }}>위기 생존 · 흑자 시작</div>
            <div className="apple-num" style={{ fontSize: "1.5rem", fontWeight: 700 }}>{survived}<span style={{ fontSize: "0.85rem", color: "#86868B", fontWeight: 500 }}>/20 · {bepMonth ? bepMonth + "개월" : "미도달"}</span></div>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <Bar label="시장 (공급공백·결제력·성장)" value={ahp.market} text={ahp.market + "점"} />
          <Bar label="접근성 (역거리·경사·유동)" value={ahp.access} text={ahp.access + "점"} />
          <Bar label="물리적 입지 (시인성·주차·승강기)" value={ahp.physical} text={ahp.physical + "점"} />
          <Bar label="점유비용 (임대료 비율)" value={ahp.cost} text={ahp.cost + "점"} />
        </div>
        <div style={{ fontSize: "0.74rem", color: "#86868B", marginTop: 8, lineHeight: 1.5 }}>
          가중치 시장 40 · 접근성 30 · 물리적 입지 15 · 점유비용 15 (가정). 신승우 외(2012)의 “시장요인 &gt; 생산요인” 순서를 따랐고, 논문 세부 가중치 원문은 확인하지 못했습니다.
        </div>
      </section>

      {/* 교차경쟁 */}
      <section className="apple-card" style={{ padding: "20px 22px" }}>
        <h2 style={{ margin: "0 0 6px", fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>반경 1km 교차경쟁</h2>
        <div style={row}><span style={label}>한의원 · 한방병원{tag("실측")}</span><span className="apple-num" style={val}>{c.km} · {c.kmHosp}</span></div>
        <div style={row}><span style={label}>통증 전문과목 (정형·신경외과·마취통증·재활, 의원+병원){tag("실측")}</span><span className="apple-num" style={val}>{c.painSpec} + 병원 {c.painHosp}</span></div>
        <div style={row}><span style={label}>통증 표방 일반의원{tag("실측")}</span><span className="apple-num" style={val}>{c.painKw}</span></div>
        <div style={row}><span style={label}>피부과 · 성형외과{tag("실측")}</span><span className="apple-num" style={val}>{c.skinSpec} · {c.skinPlastic}</span></div>
        <div style={row}><span style={label}>미용·피부 일반의원 (키워드·브랜드){tag("실측")}</span><span className="apple-num" style={val}>{c.skinKw}</span></div>
        <div style={row}><span style={label}>일반의원 전체 / 분류 불가{tag("실측")}</span><span className="apple-num" style={val}>{c.generalTotal} / {c.generalUnclassified}</span></div>
        <div style={row}><span style={label}>분류 불가분 중 통증 · 피부 추정{tag("추정")}</span><span className="apple-num" style={val}>{c.painEstFromUnclassified} · {c.skinEstFromUnclassified}</span></div>
        <div style={{ ...row, fontWeight: 700 }}><span>통증 경쟁 합계 · 피부 경쟁 합계</span><span className="apple-num">{c.painTotal} · {c.skinTotal}</span></div>
        <button type="button" className="apple-press" onClick={() => setOpenComp((x) => !x)} style={{ marginTop: 10, background: "none", border: "none", color: "#0071E3", fontSize: "0.86rem", fontWeight: 600, padding: 0, cursor: "pointer" }}>
          {openComp ? "기관명 접기" : "기관명·추정 근거 보기"}
        </button>
        {openComp && (
          <div style={{ fontSize: "0.8rem", color: "#6E6E73", lineHeight: 1.6, marginTop: 8 }}>
            <div><b style={{ color: "#1D1D1F" }}>통증 전문과목</b> {c.names.pain_spec.concat(c.names.pain_hosp).join(", ") || "없음"}</div>
            <div><b style={{ color: "#1D1D1F" }}>통증 일반의원</b> {c.names.pain_kw.join(", ") || "없음"}</div>
            <div><b style={{ color: "#1D1D1F" }}>피부과·성형외과</b> {c.names.skin_spec.concat(c.names.skin_plastic).join(", ") || "없음"}</div>
            <div><b style={{ color: "#1D1D1F" }}>미용·피부 일반의원</b> {c.names.skin_kw.join(", ") || "없음"}</div>
            <div><b style={{ color: "#1D1D1F" }}>분류 불가 일반의원</b> {c.generalUnclassifiedNames.join(", ") || "없음"}</div>
            {c.names.hosp_unclassified.length > 0 && <div><b style={{ color: "#1D1D1F" }}>진료과 미상 병원급 (미반영)</b> {c.names.hosp_unclassified.join(", ")}</div>}
            <div style={{ marginTop: 6 }}>
              추정 근거: 인허가 자료에는 일반의원의 진료과목이 없습니다. 12개 후보지 반경 1km 일반의원 {V3_POOL.general}곳 중 기관명으로 미용·피부가 확인된 곳 {V3_POOL.skinKw}곳({(V3_POOL.skinShare * 100).toFixed(1)}%), 통증 {V3_POOL.painKw}곳({(V3_POOL.painShare * 100).toFixed(1)}%)의 비율을 분류 불가 일반의원에 곱했습니다.
            </div>
          </div>
        )}
      </section>

      {/* 2SFCA + 주민특성 */}
      <section className="apple-card" style={{ padding: "20px 22px" }}>
        <h2 style={{ margin: "0 0 6px", fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>공급공백 · 주민 특성</h2>
        <div style={row}><span style={label}>2SFCA 접근성 A (인구 10만명당){tag("추정")}</span><span className="apple-num" style={val}>{v.sfca.Aper100k.toFixed(2)}</span></div>
        <div style={row}><span style={label}>집수구역 3km 내 수요인구{tag("실측")}</span><span className="apple-num" style={val}>{v.sfca.demandPopInD0.toLocaleString()}명</span></div>
        <Bar label={"비급여 결제력 (아파트 평당 " + v.demo.price.toLocaleString() + "만원, " + v.demo.priceDong + ")"} value={v.demo.spendingIndex} text={v.demo.spendingIndex.toFixed(0) + " / 100"} />
        <Bar label="65세 이상 비율" value={v.demo.elderly} max={25} text={v.demo.elderly.toFixed(1) + "%"} />
        <div style={row}><span style={label}>주간 구조 (직장인구 ÷ 동 인구){tag("추정")}</span><span style={val}>{daytimeLabel(v.factors.officeRatio)} · {v.factors.officeRatio.toFixed(2)}</span></div>
        <Bar label={"성장 지속성 (3년 인구 " + (v.demo.pop3y === null ? "미제공" : (v.demo.pop3y > 0 ? "+" : "") + v.demo.pop3y + "%") + (v.demo.pipeline ? ", 입주예정 " + v.demo.pipeline + "세대" : "") + ")"} value={v.demo.growthIndex} text={v.demo.growthIndex.toFixed(0) + " / 100"} />
        <div style={{ fontSize: "0.74rem", color: "#86868B", marginTop: 8, lineHeight: 1.5 }}>
          2SFCA: 1단계 Rⱼ = Sⱼ / Σ Pₖ·W(dₖⱼ), 2단계 Aᵢ = Σ Rⱼ·W(dᵢⱼ), 공급공백 = 12곳 중앙값 ÷ Aᵢ (1보다 크면 수요 대비 공급 부족). 반경 3km·가우시안 감쇠·공급 가중치는 가정입니다. 결제력은 최근 12개월 아파트 매매 3.3㎡당 중앙값(실거래 집계)을 12곳 안에서 로그 정규화한 대용치입니다. 65세 이상 비율 출처: {v.demo.elderlySrc}. {v.demo.pipelineNote}.
        </div>
      </section>

      {/* 현장 체크리스트 */}
      <section className="apple-card" style={{ padding: "20px 22px 8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700, letterSpacing: "-0.02em" }}>실무 현장 점수표</h2>
          <button type="button" className="apple-press" onClick={() => onField(DEFAULT_FIELD)} style={{ background: "none", border: "none", color: "#0071E3", fontSize: "0.84rem", fontWeight: 600, cursor: "pointer" }}>기본값</button>
        </div>
        <div style={{ fontSize: "0.78rem", color: "#6E6E73", margin: "6px 0 4px" }}>현장을 보고 직접 매기세요. 접근성 배수, AHP 점수, 36개월 수익·흑자 시점에 바로 반영됩니다. 기본값은 모두 가정입니다.</div>
        <button type="button" className="apple-press" onClick={() => setOpenField((x) => !x)} style={{ background: "none", border: "none", color: "#0071E3", fontSize: "0.84rem", fontWeight: 600, padding: "4px 0", cursor: "pointer" }}>{openField ? "접기" : "펼치기"}</button>
        {openField && (
          <div className="ios-group" style={{ margin: "6px -22px 0", borderRadius: 0 }}>
            {score5("flowCharacter", "유동 성격", "우리 환자층(중장년·직장인·주부)과 맞는 유동인가")}
            {score5("flowTime", "유동 시간대", "점심·퇴근 후·토요일 유동이 진료시간과 맞는가")}
            {score5("flowDirection", "유동 동선 방향", "역·정류장에서 건물 앞으로 사람이 지나가는가")}
            {score5("flowPersistence", "유동 지속성", "개발·상권 변화에도 유동이 유지될 가능성")}
            {score5("visibility", "야간 간판 시인성")}
            <div className="ios-row" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: "0.9rem", fontWeight: 500 }}>주차 방식</div>
              <AppleSegmented<ParkingType> compact options={[{ value: "self", label: "자주식" }, { value: "mechanical", label: "기계식" }, { value: "none", label: "주차 불가" }]} value={field.parking} onChange={(x) => set("parking", x)} />
            </div>
            <AppleToggle label="승강기 있음" checked={field.elevator} onChange={(x) => set("elevator", x)} />
            <AppleToggle label="장애인 접근(무단차·경사로)" checked={field.barrierFree} onChange={(x) => set("barrierFree", x)} />
            <AppleToggle label="같은 건물·인접 약국" checked={field.pharmacy} onChange={(x) => set("pharmacy", x)} />
            <AppleToggle label="같은 건물 정형외과·피부과" sub="동일 수요 진료과가 있으면 시너지보다 내부 경쟁으로 봅니다" checked={field.sameFieldInBuilding} onChange={(x) => set("sameFieldInBuilding", x)} />
          </div>
        )}
      </section>
    </div>
  );
}
