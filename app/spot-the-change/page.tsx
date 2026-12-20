import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { SpotTheChangeGame } from "./SpotTheChangeGame";

export const metadata: Metadata = { title: "Spot the Change" };

export default function SpotTheChangePage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Spot the Change"
        instructions="Two versions of a scene take turns on screen, with a blink in between. One thing is different: it changes colour or shape, vanishes, or moves. Tap it as soon as you see it. It's harder than it sounds."
      >
        <SpotTheChangeGame />
      </ExerciseIntro>
    </div>
  );
}
