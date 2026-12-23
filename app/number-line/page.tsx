import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { NumberLineGame } from "./NumberLineGame";

export const metadata: Metadata = { title: "Number Line" };

export default function NumberLinePage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Number Line"
        instructions="A number appears above a line with only its two ends labelled. Tap the line where the number belongs; then the real spot is shown in green. There's no clock: take a moment to find landmarks like the halfway point, then place it as precisely as you can."
      >
        <NumberLineGame />
      </ExerciseIntro>
    </div>
  );
}
