import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { TwinLanesGame } from "./TwinLanesGame";

export const metadata: Metadata = { title: "Twin Lanes" };

export default function TwinLanesPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Twin Lanes"
        instructions="Drive two cars at once, one per hand. Each car switches between its own two lanes, red with A and D, blue with ← and →: catch the circles, dodge the squares. It keeps speeding up until you run out of lives."
      >
        <TwinLanesGame />
      </ExerciseIntro>
    </div>
  );
}
