import type { Metadata } from "next";
import { MedicalLibrary } from "@/features/medical-library/MedicalLibrary";

export const metadata: Metadata = {
  title: "Medical Library — HUMANX",
  description: "Search diseases and anatomy topics from MedlinePlus and PubMed.",
};

export default function LibraryPage() {
  return <MedicalLibrary />;
}
