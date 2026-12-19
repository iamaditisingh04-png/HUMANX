import type { Metadata } from "next";
import { DissectionLab } from "@/features/dissection/DissectionLab";

export const metadata: Metadata = { title: "Dissection Lab — HUMANX" };

export default function DissectionPage() {
  return <DissectionLab />;
}
