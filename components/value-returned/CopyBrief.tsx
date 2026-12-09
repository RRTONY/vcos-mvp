"use client";
import { useState } from "react";

export default function CopyBrief({ text }: { text: string }) {
  const [msg, setMsg] = useState("");
  return (
    <>
      <pre id="playbook">{text}</pre>
      <button
        id="copy"
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setMsg(" Copied.");
          } catch {
            setMsg(" Select the text and copy.");
          }
        }}
      >
        Copy build brief
      </button>
      <span id="copied" role="status" className="quiet">{msg}</span>
    </>
  );
}
