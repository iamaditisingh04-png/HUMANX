import { SEQUENCE_BY_ID } from "@/features/dissection/content/sequences";
import { TOURS, type TourId } from "@/features/tour-guide/tourSteps";

/** Title and current stop of a guided tour or guided dissection; null if it does not exist. */
export function describeTour(id: string, step: number): { title: string; stop: string } | null {
  const tour = Object.hasOwn(TOURS, id) ? TOURS[id as TourId] : null;
  const guide = id.startsWith("dissection:") && Object.hasOwn(SEQUENCE_BY_ID, id.slice(11)) ? SEQUENCE_BY_ID[id.slice(11)] : null;
  const found = tour ?? guide;
  const stop = found?.steps[step];
  return found && stop ? { title: found.title, stop: stop.title } : null;
}
