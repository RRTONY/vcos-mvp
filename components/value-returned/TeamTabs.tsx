"use client";
import { useState } from "react";

// Work lanes and the next change worth making. No figures: nothing here is scored.
const PEOPLE = [
  { name: "Sam", lane: "Operations and escalation", evidence: "The hours update points to the first reconciled week as the test. It does not measure time returned to Tony.", url: "https://ramprate.slack.com/archives/C08K6KM53FV/p1796450664888999", next: "Close one recurring escalation end to end. Link the before/after owner trail and a selling block that Tony actually used." },
  { name: "Chit", lane: "Web recovery and VCoS", evidence: "The Friday work note reports a faster hourly check. That is an owner-reported runtime change, not verified CEO minutes or sale value.", url: "https://ramprate.slack.com/archives/C08K6KM53FV/p1796421850650079", next: "Attach two comparable timing runs and a signed-out production check. Track how many human interventions the faster check actually prevented." },
  { name: "Darryl", lane: "Flow Circuit and automation", evidence: "The team map and method exist. No confirmed denominator for work reshaped or time returned.", url: "https://ramprate.slack.com/archives/C0C1D7Z6U1F/p1796514923062349", next: "Choose one reassigned recurring task. Capture cycle time, rework and owner time before/after; record who accepted the result." },
  { name: "Kim", lane: "Hours and operational proof", evidence: "A joint reconciliation work item exists. A completed matching week and measured hours returned are not established.", url: "https://app.clickup.com/t/1gamgkauefb", next: "Reconcile one clean week of logged hours and weekly reports without counting the same hours twice. Link the signed-off result." },
  { name: "Alex", lane: "Commercial diligence", evidence: "The Friday portfolio review identifies a commercial workstream but does not establish closed risk or realized value.", url: "https://app.clickup.com/t/1gamgkauw26", next: "Bring back one accepted commercial decision with approval date, prior risk and money or CEO time actually saved." },
  { name: "Josh", lane: "Legal diligence", evidence: "The private Friday portfolio review lists open work. No matched risk-reduction evidence for a GemMark.", url: "#evidence", next: "Link a dated sign-off that closed a named risk. Use a non-privileged outcome summary only." },
  { name: "Rob", lane: "Health partnerships", evidence: "A Tailored Script term sheet and a proposed counter exist. That is progress evidence, not realized economics.", url: "https://ramprate.slack.com/archives/C08K6KM53FV/p1796643578135339", next: "Capture signed or accepted economics and the task Tony no longer needs to own; keep possible pipeline outside realized value." },
] as const;

export default function TeamTabs() {
  const [i, setI] = useState(0);
  const p = PEOPLE[i];
  return (
    <>
      <div className="value-picker" id="value-picker" role="group" aria-label="Select a teammate">
        {PEOPLE.map((m, idx) => (
          <button key={m.name} type="button" aria-pressed={idx === i} onClick={() => setI(idx)}>{m.name}</button>
        ))}
      </div>
      <div className="value-card" id="value-card" aria-live="polite">
        <div className="value-head">
          <div>
            <p className="eyebrow">GemMark · Confirmed outcomes only</p>
            <h3 id="value-person">{p.name}</h3>
            <p id="value-lane" className="quiet">{p.lane}</p>
          </div>
          <div className="value-ring" aria-label="GemMark not scored"><span>—</span></div>
        </div>
        <div className="value-read"><b>Unscored</b><p className="quiet">No complete matched outcome set. Missing proof is not a poor result.</p></div>
        <div className="value-lenses">
          <div><span>SELF</span><strong>Not measured</strong><small>Net working minutes returned</small></div>
          <div><span>TONY</span><strong>Not measured</strong><small>Net selling minutes reclaimed and used</small></div>
          <div><span>COMPANY</span><strong>Not measured</strong><small>Risk removed or realized value</small></div>
          <div><span>WORLD</span><strong>Not assessed</strong><small>Customer, community or environmental effect</small></div>
        </div>
        <div className="value-proof">
          <p className="eyebrow">What the record supports</p>
          <p id="value-evidence">{p.evidence}</p>
          <a id="value-source" href={p.url}>Open source</a>
        </div>
        <div className="value-next"><p className="eyebrow">Make the next week better</p><p id="value-next">{p.next}</p></div>
        <details id="value-notes">
          <summary>Build a proof note for this person</summary>
          <form id="value-form" onSubmit={(e) => e.preventDefault()}>
            <label>Work outcome or risk closed<input disabled placeholder="Example: a failed lead handoff now passes" /></label>
            <div className="value-inputs">
              <label>Before<input disabled placeholder="Baseline, period and denominator" /></label>
              <label>After<input disabled placeholder="Verified result in the same units" /></label>
              <label>Own net minutes freed<input disabled placeholder="Optional" /></label>
              <label>Tony’s net selling minutes used<input disabled placeholder="Optional" /></label>
            </div>
            <label>Evidence URL<input disabled placeholder="Link the actual work record or receipt" /></label>
            <label>Next improvement and how to test it<input disabled /></label>
            <button type="submit" disabled>Prepare proof note</button>
            <p className="quiet" role="status">Coming soon. Not wired yet: nothing is saved, scored, or sent.</p>
          </form>
        </details>
      </div>
    </>
  );
}
