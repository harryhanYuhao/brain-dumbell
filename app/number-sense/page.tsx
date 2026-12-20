import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { NumberSenseGame } from "./NumberSenseGame";

export const metadata: Metadata = { title: "Number Sense" };

export default function NumberSensePage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Number Sense"
        instructions="Two clouds of dots flash up, too briefly to count. Which side has more? Go with your gut. The pairs get closer as you get them right, and your score is a Weber fraction: how big a difference you need to notice it."
      >
        <NumberSenseGame />
      </ExerciseIntro>
    </div>
  );
}
