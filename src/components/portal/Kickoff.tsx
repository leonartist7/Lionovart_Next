"use client";

import { useState } from "react";
import { fields, services, transition, type Brief } from "@/lib/portal/kickoff";

type Props = {
  initial: Brief;
  slug: string;
  mode: "studio" | "client" | "read";
  demo?: "client" | "studio";
  hasProjects: boolean;
};

const button = "min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";
const secondary = "min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";
const control = "mt-1.5 block w-full rounded-xl border border-border bg-background p-3 text-base font-normal focus-visible:outline-primary";

export function Kickoff({ initial, slug, mode, demo, hasProjects }: Props) {
  const [brief, setBrief] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(!hasProjects || (mode === "studio" && initial.stage === "submitted"));
  const studio = mode === "studio";
  const editing = mode === "client" && brief.stage === "draft";
  const reviewing = studio && brief.stage === "submitted";
  const status = brief.stage === "accepted" ? "Brief approved" : reviewing ? "Review client brief" :
    brief.stage === "submitted" ? "With the studio" : editing ? (brief.revision ? "Continue your brief" : "Start your brief") :
    brief.revision ? "Draft in progress" : "Waiting for client";
  const path = (page: string) => "/portal/" + encodeURIComponent(slug) + "/" + page + (demo ? "?view=" + demo : "");
  async function save(action: string, values: object = {}) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    const input = { ...values, action, revision: brief.revision };
    try {
      let next: Brief | null;
      if (demo) {
        next = transition(brief, input, studio);
      } else {
        const response = await fetch("/api/portal/" + encodeURIComponent(slug) + "/kickoff", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
        });
        const result = await response.json();
        if (!response.ok) { setError(result.error || "Could not save. Check your access."); return; }
        next = result.brief;
      }
      if (!next) { setError("Choose a service and complete the required fields before submitting."); return; }
      setBrief(next);
      setNotice(action === "save" ? "Draft saved." : action === "return" ? "Reopened for client edits." :
        action === "submit" ? "Submitted for studio review." : "Approved by the studio.");
    } catch {
      setError("Save unconfirmed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Project kickoff" className="bg-card border-border mt-6 rounded-2xl border">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-4 rounded-2xl p-5 text-left hover:bg-muted/50">
        <span>
          <span className="text-muted-foreground block text-xs font-medium">Workspace kickoff{demo ? " · Preview only" : ""}</span>
          <span className="font-heading mt-1 block text-xl font-semibold tracking-tight">{status}</span>
        </span>
        <span className="text-2xl" aria-hidden>{open ? "−" : "+"}</span>
      </button>
      <div hidden={!open} className="px-5 pb-5">
        {demo && <p className="mb-4 text-sm">Preview changes reset when you leave this page.</p>}
        {editing ? (
          <form onChange={() => setNotice("")} onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
            void save(action === "submit" ? "submit" : "save", Object.fromEntries(data));
          }}>
            <p className="text-muted-foreground mb-4 max-w-prose text-sm">Everyone in this workspace can read saved drafts. Leave out passwords and private account details.</p>
            <fieldset disabled={busy} className="grid min-w-0 gap-4 md:grid-cols-2">
              <label className="text-sm font-medium md:col-span-2">Service
                <select name="service" className={control} required defaultValue={brief.service}>
                  <option value="">Choose a service</option>
                  {services.map(s => <option key={s}>{s}</option>)}
                </select>
              </label>
              {fields.map(([key, label, hint], i) => (
                <label key={key} className="min-w-0 text-sm font-medium">{label}{i > 1 && " (optional)"}
                  <textarea name={key} className={control} rows={3} defaultValue={brief[key]} placeholder={hint} maxLength={1000} required={i < 2} />
                </label>
              ))}
              <div className="flex flex-wrap gap-2 md:col-span-2">
                <button className={button} value="submit">Submit for review</button>
                <button className={secondary} value="save" formNoValidate>Save draft</button>
              </div>
            </fieldset>
          </form>
        ) : brief.revision ? (
          <>
            <p className="mb-4 font-medium">{brief.service}</p>
            <dl className="grid gap-4 md:grid-cols-2">
              {fields.map(([key, label]) => brief[key] && (
                <div className="min-w-0" key={key}><dt className="text-muted-foreground text-xs">{label}</dt>
                  <dd className="mt-1 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{brief[key]}</dd></div>
              ))}
            </dl>
            {reviewing && <div className="mt-5 flex flex-wrap gap-2">
              <button className={button} disabled={busy} onClick={() => save("accept")}>Approve brief</button>
              <button className={secondary} disabled={busy} onClick={() => save("return")}>Reopen for edits</button>
            </div>}
          </>
        ) : <p className="text-muted-foreground text-sm">A client with contributor access can start the brief here. Saved details will appear in this workspace.</p>}
        <p role="status" className="mt-3 text-sm">{busy ? "Saving…" : notice}</p>
        {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
        <div className="border-border mt-4 flex flex-wrap gap-x-5 border-t pt-2 text-sm font-medium">
          {["messages", "assets", "connections", "calendar"].map((page, i) =>
            <a key={page} className="inline-flex min-h-11 items-center hover:underline" href={path(page)}>
              {["Messages", "Files", "Shared links", "Calendar"][i]}
            </a>)}
        </div>
      </div>
    </section>
  );
}
