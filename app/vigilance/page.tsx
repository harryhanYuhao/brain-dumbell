import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { VigilanceGame } from "./VigilanceGame";

export const metadata: Metadata = { title: "Vigilance" };

export default function VigilancePage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Vigilance"
        instructions="Watch the marker step around the ring, one position at a time. Every so often it skips a position and jumps two; press the moment you see it. The ring answers back at once — a catch, a press on a normal step, or a skip that slipped past. Pressing on a normal step cancels one of your catches, so don't guess."
      >
        <VigilanceGame />
      </ExerciseIntro>
    </div>
  );
}
