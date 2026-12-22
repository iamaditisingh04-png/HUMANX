"use client";

import { CourseBuilder } from "./CourseBuilder";
import { Studio } from "./Studio";
import { StudioGate } from "./StudioGate";

export function CourseBuilderPage({ id }: { id: string }) {
  return <StudioGate>{() => <CourseBuilder id={id} />}</StudioGate>;
}

export function StudioHomePage() {
  return <StudioGate>{(roles) => <Studio roles={roles} />}</StudioGate>;
}
