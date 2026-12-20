import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { SnapshotGame } from "./SnapshotGame";

export const metadata: Metadata = { title: "Colour Snapshot" };

export default function SnapshotPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Colour Snapshot"
        instructions="Keep your eyes on the cross. A handful of coloured squares flashes up for a split second, then one of them comes back. Is it the same colour as before, or has it changed? Your score is how many squares you held in mind from a single glance."
      >
        <SnapshotGame />
      </ExerciseIntro>
    </div>
  );
}
