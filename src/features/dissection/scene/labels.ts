/** DOM nodes of the lab's label overlay; LabelLayout (inside the canvas) positions them each frame. */
export interface LabelNodes {
  text: HTMLElement;
  line: SVGLineElement;
  dot: SVGCircleElement;
}
export const labelNodes = new Map<string, LabelNodes>();
