"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useTutorStore } from "./tutorStore";

// The tutor brings the question bank, quiz runner and written content; load it the first time it opens.
const TutorPanel = dynamic(() => import("./TutorPanel").then((m) => m.TutorPanel), { ssr: false });

/** HUMANX Intelligence beside whatever the student is studying (the Intelligence page has it full size). */
export function TutorDock() {
  const open = useTutorStore((s) => s.open);
  const [used, setUsed] = useState(open);
  useEffect(() => {
    if (open) setUsed(true);
  }, [open]);
  // Once loaded it stays mounted, so closing plays its exit animation.
  return used ? <TutorPanel /> : null;
}
