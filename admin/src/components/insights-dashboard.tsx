"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { getReportDateBounds } from "@/lib/report-query";

type Question = {
  id: string; sort_order: number; text: string; type: "text" | "multiple_choice";
  option_1: string | null; option_2: string | null; option_3: string | null; option_4: string | null;
};
type Answer = {
  survey_id: string; question_id: string; text_value: string | null; selected_option: number | null;
  surveys: { panchayat_id: string } | { panchayat_id: string }[] | null;
};

const COLORS = ["#205a91", "#d9822b", "#2e7a6c", "#7061a8"];
const PAGE = 1000;
const MAX_ROWS = 50000;

const optionsOf = (q: Question) => [q.option_1, q.option_2, q.option_3, q.option_4].map((o) => o ?? "");
const panchayatOf = (a: Answer) => (Array.isArray(a.surveys) ? a.surveys[0]?.panchayat_id : a.surveys?.panchayat_id) ?? "";
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 1000) / 10 : 0);

export function InsightsDashboard() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [surveyCount, setSurveyCount] = useState(0);
  const [panchayatId, setPanchayatId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [breakdownId, setBreakdownId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      void (async () => {
        if (!isSupabaseConfigured) throw new Error("Supabase is not configured.");
        const supabase = getSupabaseClient();
        const bounds = getReportDateBounds(dateFrom, dateTo);
        const [qResult, pResult] = await Promise.all([
          supabase.from("questions").select("id,sort_order,text,type,option_1,option_2,option_3,option_4").eq("is_active", true).order("sort_order"),
          supabase.from("panchayats").select("id,name").order("name"),
        ]);
        if (qResult.error) throw qResult.error;
        if (pResult.error) throw pResult.error;

        let surveyQuery = supabase.from("surveys").select("id", { count: "exact", head: true });
        if (panchayatId) surveyQuery = surveyQuery.eq("panchayat_id", panchayatId);
        if (bounds.from) surveyQuery = surveyQuery.gte("finished_at", bounds.from);
        if (bounds.toExclusive) surveyQuery = surveyQuery.lt("finished_at", bounds.toExclusive);
        const countResult = await surveyQuery;
        if (countResult.error) throw countResult.error;

        const collected: Answer[] = [];
        let cut = false;
        for (let from = 0; ; from += PAGE) {
          let query = supabase
            .from("answers")
            .select("survey_id,question_id,text_value,selected_option,surveys!inner(panchayat_id,finished_at)")
            .order("survey_id")
            .order("question_id")
            .range(from, from + PAGE - 1);
          if (panchayatId) query = query.eq("surveys.panchayat_id", panchayatId);
          if (bounds.from) query = query.gte("surveys.finished_at", bounds.from);
          if (bounds.toExclusive) query = query.lt("surveys.finished_at", bounds.toExclusive);
          const { data, error: answerError } = await query;
          if (answerError) throw answerError;
          const rows = (data ?? []) as unknown as Answer[];
          collected.push(...rows);
          if (rows.length < PAGE) break;
          if (collected.length >= MAX_ROWS) { cut = true; break; }
        }
        if (!active) return;
        setQuestions((qResult.data ?? []) as Question[]);
        setNames(Object.fromEntries((pResult.data ?? []).map((p) => [p.id, p.name])));
        setSurveyCount(countResult.count ?? 0);
        setAnswers(collected);
        setTruncated(cut);
        setLoading(false);
      })().catch((caught) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "Could not load survey insights.");
        setLoading(false);
      });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [panchayatId, dateFrom, dateTo]);

  const byQuestion = useMemo(() => {
    const map: Record<string, Answer[]> = {};
    for (const a of answers) (map[a.question_id] ??= []).push(a);
    return map;
  }, [answers]);

  const choiceQuestions = questions.filter((q) => q.type === "multiple_choice");
  const breakdownQuestion = choiceQuestions.find((q) => q.id === breakdownId) ?? null;
  const panchayatIds = [...new Set(answers.map(panchayatOf).filter(Boolean))];

  return (
    <main style={{ minHeight: "100vh", padding: 24, background: "var(--canvas)" }}>
      <section style={{ maxWidth: 1100, margin: "0 auto", display: "grid", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <h1 style={{ margin: 0 }}>Survey insights</h1>
          <button className="button button-secondary" onClick={() => window.print()}>Print / Save as PDF</button>
        </div>
        {error ? <p role="alert" style={{ color: "var(--red)" }}>{error}</p> : null}
        <div className="report-filters" style={{ margin: 0 }}>
          <select aria-label="Filter Panchayat" value={panchayatId} onChange={(e) => setPanchayatId(e.target.value)}>
            <option value="">All Panchayats</option>
            {Object.entries(names).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <input aria-label="Start date" type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} />
          <input aria-label="End date" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        {loading ? <p>Loading insights...</p> : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 14 }}>
              <Stat label="Surveys completed" value={surveyCount} />
              <Stat label="Answers recorded" value={answers.length} />
              <Stat label="Panchayats covered" value={panchayatIds.length} />
              <Stat label="Questions" value={questions.length} />
            </div>
            {truncated ? <p style={{ color: "var(--amber)" }}>Showing the first {MAX_ROWS.toLocaleString()} answers. Narrow the filters for exact figures.</p> : null}

            {choiceQuestions.length ? (
              <article style={card}>
                <h2 style={{ marginTop: 0 }}>Compare Panchayats</h2>
                <select aria-label="Question to compare" value={breakdownId} onChange={(e) => setBreakdownId(e.target.value)} style={{ maxWidth: "100%", minHeight: 40, padding: 8, borderRadius: 8, border: "1px solid var(--line-strong)" }}>
                  <option value="">Choose a question...</option>
                  {choiceQuestions.map((q) => <option key={q.id} value={q.id}>{q.text.split("\n")[0]}</option>)}
                </select>
                {breakdownQuestion ? <Breakdown q={breakdownQuestion} answers={byQuestion[breakdownQuestion.id] ?? []} names={names} /> : <p style={{ color: "var(--muted)" }}>Pick a question to see how each Panchayat answered.</p>}
              </article>
            ) : null}

            {!questions.length ? <p>No active questions yet.</p> : questions.map((q) => (
              <QuestionCard key={q.id} q={q} answers={byQuestion[q.id] ?? []} />
            ))}
          </>
        )}
      </section>
    </main>
  );
}

const card: React.CSSProperties = { background: "white", border: "1px solid var(--line)", borderRadius: 12, padding: 18, breakInside: "avoid" };

function Stat({ label, value }: { label: string; value: number }) {
  return <div style={card}><div style={{ fontSize: 34, fontWeight: 700, color: "var(--blue)" }}>{value.toLocaleString()}</div><div style={{ color: "var(--muted)" }}>{label}</div></div>;
}

function QuestionCard({ q, answers }: { q: Question; answers: Answer[] }) {
  const [first, ...rest] = q.text.split("\n");
  const heading = (
    <>
      <h3 style={{ margin: "0 0 2px" }}>{first}</h3>
      {rest.length ? <p style={{ margin: "0 0 10px", color: "var(--ink-soft)" }}>{rest.join(" ")}</p> : null}
    </>
  );
  if (q.type === "text") {
    const texts = answers.map((a) => a.text_value?.trim()).filter((t): t is string => !!t);
    return (
      <article style={card}>
        {heading}
        <p style={{ color: "var(--muted)" }}>{texts.length} written responses</p>
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
          {texts.slice(0, 8).map((t, i) => <li key={i}>{t}</li>)}
        </ul>
        {texts.length > 8 ? <p style={{ color: "var(--muted)" }}>Latest 8 of {texts.length} shown. Full list is in Survey results.</p> : null}
      </article>
    );
  }
  const opts = optionsOf(q);
  const counts = opts.map((_, i) => answers.filter((a) => a.selected_option === i + 1).length);
  const total = counts.reduce((s, n) => s + n, 0);
  const max = Math.max(1, ...counts);
  return (
    <article style={card}>
      {heading}
      <p style={{ margin: "0 0 10px", color: "var(--muted)" }}>{total} responses</p>
      <div style={{ display: "grid", gap: 10 }}>
        {opts.map((label, i) => (
          <div key={i}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span>{label}</span><b>{pct(counts[i], total)}% <span style={{ color: "var(--muted)", fontWeight: 400 }}>({counts[i]})</span></b>
            </div>
            <div style={{ height: 14, background: "var(--blue-soft)", borderRadius: 7, overflow: "hidden" }}>
              <div style={{ width: `${(counts[i] / max) * 100}%`, height: "100%", background: COLORS[i], borderRadius: 7 }} />
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}

function Breakdown({ q, answers, names }: { q: Question; answers: Answer[]; names: Record<string, string> }) {
  const opts = optionsOf(q);
  const ids = [...new Set(answers.map(panchayatOf).filter(Boolean))];
  if (!ids.length) return <p>No answers yet.</p>;
  return (
    <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
        {opts.map((label, i) => <span key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: COLORS[i], display: "inline-block" }} />{label}</span>)}
      </div>
      {ids.map((id) => {
        const mine = answers.filter((a) => panchayatOf(a) === id);
        const counts = opts.map((_, i) => mine.filter((a) => a.selected_option === i + 1).length);
        const total = counts.reduce((s, n) => s + n, 0);
        return (
          <div key={id}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><b>{names[id] ?? "Unknown Panchayat"}</b><span style={{ color: "var(--muted)" }}>{total} responses</span></div>
            <div style={{ display: "flex", height: 22, borderRadius: 6, overflow: "hidden", background: "var(--line)" }}>
              {counts.map((n, i) => n ? <div key={i} title={`${opts[i]}: ${pct(n, total)}%`} style={{ width: `${pct(n, total)}%`, background: COLORS[i], color: "white", fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center" }}>{pct(n, total) >= 8 ? `${Math.round(pct(n, total))}%` : ""}</div> : null)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
