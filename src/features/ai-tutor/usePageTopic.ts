"use client";

import { useEffect } from "react";
import type { TopicKey } from "@/data/topics";
import { useTutorStore } from "./tutorStore";

/** Tells the tutor what a page without a 3D view is about, for as long as the page is open. */
export function usePageTopic(topic: TopicKey | null) {
  useEffect(() => {
    useTutorStore.getState().setPageTopic(topic);
    return () => useTutorStore.getState().setPageTopic(null);
  }, [topic]);
}
