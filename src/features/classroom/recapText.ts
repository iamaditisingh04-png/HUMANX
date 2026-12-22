import { getTopic } from "@/data/topics";

export const formatTopic = (key: string) => getTopic(key)?.title ?? "";
