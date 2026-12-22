import { getTopic, membersOfBase } from "@/data/topics";
import type { SimId } from "@/features/living-human/simStore";
import type { TutorMessage } from "./tutorStore";
import type { TutorContext } from "./types";
import { organsIn, systemsIn, understand } from "./understand";

/**
 * "Where is it?" after an answer about the liver means the liver, unless the student has since
 * selected something else. Returns the context to answer with.
 */
export function followUp(question: string, ctx: TutorContext, last: TutorMessage | undefined): TutorContext {
  const topic = getTopic(last?.answer?.topic);
  if (!topic || !last?.context) return ctx;
  const was = last.context;
  const moved = was.organId !== ctx.organId || was.diseaseId !== ctx.diseaseId || was.systemId !== ctx.systemId || was.simId !== ctx.simId || was.world !== ctx.world;
  const blank: TutorContext = { ...ctx, organId: null, systemId: null, diseaseId: null, simId: null };
  const u = understand(question, blank);
  if (moved || organsIn(question).length || systemsIn(question).length || u.sim || u.disease || u.link) return ctx;
  if (topic.kind === "organ") return { ...blank, organId: ctx.organId && membersOfBase(topic.id).includes(ctx.organId) ? ctx.organId : membersOfBase(topic.id)[0] };
  if (topic.kind === "system") return { ...blank, systemId: topic.system };
  if (topic.kind === "disease") return { ...blank, diseaseId: topic.id, organId: ctx.diseaseId === topic.id ? ctx.organId : null };
  return { ...blank, simId: topic.id as SimId };
}
