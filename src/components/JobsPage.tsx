"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import "@/app/jobs.css";

type Status = "new" | "applied" | "not_applied";
type Fields = { title: string; company: string; location: string; work_model: string; url: string; fit_note: string };
type Job = { id: string; title: string; company: string; location: string | null; work_model: string | null; url: string | null; fit_note: string | null; status: Status; applied_at: string | null; not_applied_reason: string | null };
const columns = "id,title,company,location,work_model,url,fit_note,status,applied_at,not_applied_reason";
const emptyFields: Fields = { title: "", company: "", location: "", work_model: "", url: "", fit_note: "" };

function jobLink(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export default function JobsPage({ client, ownerId, timezone, onCountChange }: { client: SupabaseClient; ownerId: string; timezone: string; onCountChange: (delta: number) => void }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState<Status>("new");
  const [fields, setFields] = useState<Fields>(emptyFields);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [reasonEditor, setReasonEditor] = useState<{ jobId: string; reason: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error } = await client.from("job_tracker_entries").select(columns)
          .eq("user_id", ownerId).order("created_at", { ascending: false });
        if (error) throw error;
        if (active) setJobs(data);
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [client, ownerId, retry]);

  async function addJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const title = fields.title.trim();
    const company = fields.company.trim();
    const rawUrl = fields.url.trim();
    const url = rawUrl ? jobLink(rawUrl) : null;
    if (!title || !company) { setError("Bitte gib die Stelle und das Unternehmen ein."); return; }
    if (rawUrl && (!url || url.length > 2048)) { setError("Bitte gib einen gültigen HTTP- oder HTTPS-Link ein."); return; }
    setPending("add");
    try {
      const { data, error } = await client.from("job_tracker_entries").insert({
        title, company, url,
        location: fields.location.trim() || null,
        work_model: fields.work_model.trim() || null,
        fit_note: fields.fit_note.trim() || null,
      }).select(columns).single();
      if (error?.code === "23505") { setError("Diese Stelle ist bereits gespeichert."); return; }
      if (error) throw error;
      setJobs(previous => [data, ...previous]);
      onCountChange(1);
      setTab("new");
      setFields(emptyFields);
      setShowForm(false);
      setAnnouncement("Stelle gespeichert.");
    } catch {
      setError("Die Stelle konnte nicht gespeichert werden. Bitte versuche es erneut.");
    } finally {
      setPending(null);
    }
  }

  async function changeStatus(job: Job, status: Status, reason = "") {
    if (pending) return;
    setPending(job.id);
    setError("");
    try {
      const { data, error } = await client.from("job_tracker_entries")
        .update({ status, applied_at: status === "applied" ? new Date().toISOString() : null,
          not_applied_reason: status === "not_applied" ? reason.trim() || null : null })
        .eq("id", job.id).eq("user_id", ownerId).eq("status", job.status).select(columns).single();
      if (error) throw error;
      setJobs(previous => previous.map(item => item.id === job.id ? data : item));
      onCountChange(Number(status === "new") - Number(job.status === "new"));
      setReasonEditor(null);
      setAnnouncement(status === "applied" ? "Stelle nach „Beworben“ verschoben." : status === "not_applied" ? (job.status === status ? "Begründung gespeichert." : "Stelle nach „Nicht beworben“ verschoben.") : "Stelle nach „Neue Stellen“ verschoben.");
    } catch {
      setError("Der Status konnte nicht geändert werden. Bitte versuche es erneut.");
    } finally {
      setPending(null);
    }
  }

  const newCount = jobs.filter(job => job.status === "new").length;
  const appliedCount = jobs.filter(job => job.status === "applied").length;
  const notAppliedCount = jobs.filter(job => job.status === "not_applied").length;
  const visible = jobs.filter(job => job.status === tab);
  if (tab === "applied") visible.sort((a, b) => (b.applied_at ?? "").localeCompare(a.applied_at ?? ""));
  const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: timezone });
  const updateField = (field: keyof Fields, value: string) => setFields(previous => ({ ...previous, [field]: value }));
  const switchTab = (next: Status) => { setTab(next); setReasonEditor(null); setError(""); };

  return (
    <section className="jobs-board" lang="de" aria-labelledby="job-heading">
      <header className="jobs-heading">
        <div><span className="eyebrow">PERSÖNLICHE STELLENSUCHE</span><h2 id="job-heading">Jobs</h2></div>
        <button type="button" className="primary-button compact" aria-expanded={showForm} aria-controls="jobs-add"
          disabled={loading || loadError || !!pending} onClick={() => { setError(""); setShowForm(!showForm); }}>
          {showForm ? "Schließen" : "+ Stelle hinzufügen"}
        </button>
      </header>
      <p className="jobs-subtitle">Speichere interessante Stellen und behalte deine Bewerbungen im Blick. Diese Liste ist nur für dich sichtbar.</p>
      <div role="status" aria-live="polite">{announcement}</div>
      {error && <p className="jobs-error" role="alert">{error}</p>}
      {showForm && (
        <form id="jobs-add" className="jobs-form" onSubmit={addJob}>
          <div className="jobs-fields">
            <label>Stellenbezeichnung <input required maxLength={200} value={fields.title} onChange={event => updateField("title", event.target.value)} /></label>
            <label>Unternehmen <input required maxLength={200} value={fields.company} onChange={event => updateField("company", event.target.value)} /></label>
            <label>Ort <input maxLength={200} value={fields.location} onChange={event => updateField("location", event.target.value)} /></label>
            <label>Arbeitsmodell <input maxLength={120} value={fields.work_model} onChange={event => updateField("work_model", event.target.value)} placeholder="z. B. Hybrid" /></label>
            <label className="jobs-wide">Bewerbungslink <input type="url" maxLength={2048} value={fields.url} onChange={event => updateField("url", event.target.value)} placeholder="https://" /></label>
            <label className="jobs-wide">Notiz <textarea rows={2} maxLength={2000} value={fields.fit_note} onChange={event => updateField("fit_note", event.target.value)} /></label>
          </div>
          <button type="submit" className="primary-button compact" disabled={!!pending}>{pending === "add" ? "Speichert …" : "Stelle speichern"}</button>
        </form>
      )}
      <div className="jobs-filters" role="group" aria-label="Bewerbungsstatus">
        <button type="button" aria-pressed={tab === "new"} onClick={() => switchTab("new")}>Neue Stellen{newCount > 0 ? ` (${newCount})` : ""}</button>
        <button type="button" aria-pressed={tab === "applied"} onClick={() => switchTab("applied")}>Beworben{appliedCount > 0 ? ` (${appliedCount})` : ""}</button>
        <button type="button" aria-pressed={tab === "not_applied"} onClick={() => switchTab("not_applied")}>Nicht beworben{notAppliedCount > 0 ? ` (${notAppliedCount})` : ""}</button>
      </div>
      {loading ? <p role="status">Stellen werden geladen …</p> : loadError ? (
        <div className="jobs-empty">
          <p role="alert">Die Stellen konnten nicht geladen werden.</p>
          <button type="button" className="primary-button compact" onClick={() => { setLoading(true); setLoadError(false); setRetry(current => current + 1); }}>Erneut versuchen</button>
        </div>
      ) : !visible.length ? (
        <p className="jobs-empty">{tab === "new" ? "Noch keine neuen Stellen gespeichert." : tab === "applied" ? "Noch keine Stelle als beworben markiert." : "Noch keine Stelle als nicht beworben markiert."}</p>
      ) : (
        <ul className="jobs-list">
          {visible.map(job => {
            const link = job.url && jobLink(job.url);
            return (
              <li className="job-card" key={job.id}>
                <div>
                  <h3>{job.title}</h3>
                  <p>{[job.company, job.location, job.work_model].filter(Boolean).join(" · ")}</p>
                  {job.fit_note && <p className="job-note">{job.fit_note}</p>}
                  {job.applied_at && <p>Beworben am {dateFormat.format(new Date(job.applied_at))}</p>}
                  {job.status === "not_applied" && job.not_applied_reason && <p className="job-note"><strong>Begründung:</strong> {job.not_applied_reason}</p>}
                </div>
                <div className="job-actions">
                  {link && <a className="jobs-link" href={link} target="_blank" rel="noopener noreferrer">Anzeige öffnen</a>}
                  <button type="button" className="primary-button compact" disabled={!!pending} onClick={() => void changeStatus(job, tab === "new" ? "applied" : "new")}>
                    {pending === job.id ? "Speichert …" : tab === "new" ? "Als beworben markieren" : "Zurück zu „Neue Stellen“"}
                  </button>
                  {tab !== "applied" && (
                    <button type="button" className="jobs-secondary" disabled={!!pending}
                      aria-expanded={reasonEditor?.jobId === job.id}
                      aria-controls={`job-reason-${job.id}`}
                      onClick={() => { setError(""); setReasonEditor({ jobId: job.id, reason: job.not_applied_reason ?? "" }); }}>
                      {tab === "new" ? "Nicht beworben" : "Begründung ändern"}
                    </button>
                  )}
                </div>
                {reasonEditor?.jobId === job.id && (
                  <form id={`job-reason-${job.id}`} className="job-reason-form" onSubmit={event => {
                    event.preventDefault();
                    void changeStatus(job, "not_applied", reasonEditor.reason);
                  }}>
                    <div className="jobs-fields">
                      <label className="jobs-wide">Warum nicht beworben? (optional)
                        <textarea rows={3} maxLength={1000} placeholder="z. B. Anforderungen, Standort oder Sprache"
                          value={reasonEditor.reason} disabled={!!pending}
                          onChange={event => setReasonEditor({ jobId: job.id, reason: event.target.value })} />
                      </label>
                    </div>
                    <div className="job-actions">
                      <button type="submit" className="primary-button compact" disabled={!!pending}>
                        {pending === job.id ? "Speichert …" : "Speichern"}
                      </button>
                      <button type="button" className="jobs-secondary" disabled={!!pending} onClick={() => setReasonEditor(null)}>Abbrechen</button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
