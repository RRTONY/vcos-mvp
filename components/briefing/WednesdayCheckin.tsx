"use client";

// Wednesday check-in for the Thursday meeting (Darryl's handoff, phase 5,
// docs/01 §6): a pop-up on app open from Wednesday 00:00 until 12:00 PT on the
// meeting day (follows a moved meeting via lib/cycle.ts), once per meeting per
// person, only for people on the check-in roster. Not shown on the Questions
// tab itself. An admin's Skip hides it for this browser session only.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useCheckins } from "@/hooks/useCheckins";
import { useMe } from "@/hooks/useMe";
import { promptMode } from "@/lib/cycle";
import QuestionPrompt from "./QuestionPrompt";

const skipKey = (meetingId: string) => `vcos.cc.skipCheckin.${meetingId}`;

export default function WednesdayCheckin() {
  const pathname = usePathname();
  const checkins = useCheckins();
  const { isAdmin } = useMe();
  const [hidden, setHidden] = useState(false);
  const meeting = checkins.meeting;

  useEffect(() => {
    if (!meeting) return;
    try {
      setHidden(sessionStorage.getItem(skipKey(meeting.id)) === "1");
    } catch {
      /* private mode */
    }
  }, [meeting]);

  if (!meeting || !checkins.inRoster || hidden) return null;
  if (pathname.startsWith("/command-centre/questions")) return null;
  if (promptMode({ meeting, hasCheckin: checkins.answered }) !== "wednesday") return null;

  return (
    <QuestionPrompt
      variant="wednesday"
      meeting={meeting}
      checkins={checkins}
      isAdmin={isAdmin}
      onDone={() => {
        setHidden(true);
        try {
          sessionStorage.setItem(skipKey(meeting.id), "1");
        } catch {
          /* private mode */
        }
      }}
    />
  );
}
