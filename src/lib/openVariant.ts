import type { AnatomyVariant } from "@/types/anatomy";

/**
 * The body model that is open, for content code that runs outside React. Written only by the
 * viewer store. On the server it stays at the default, so server code passes the variant itself.
 */
export const openVariant: { current: AnatomyVariant } = { current: "male" };
