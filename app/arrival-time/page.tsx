import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { ArrivalTimeGame } from "./ArrivalTimeGame";

export const metadata: Metadata = { title: "Arrival Time" };

export default function ArrivalTimePage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Arrival Time"
        instructions="A ball rolls steadily towards a red line, then disappears into a tunnel. Press Space or tap the track at the exact moment you think it crosses the line. Watch its speed while you can see it, then keep it moving in your head."
      >
        <ArrivalTimeGame />
      </ExerciseIntro>
    </div>
  );
}
