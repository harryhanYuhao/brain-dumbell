import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { MirrorTraceGame } from "./MirrorTraceGame";

export const metadata: Metadata = { title: "Mirror Trace" };

export default function MirrorTracePage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Mirror Trace"
        instructions="Steer the dot all the way round the star, staying inside the shaded band. The catch: the controls are mirrored, so the dot moves the opposite way to your hand. Drag anywhere on the board, lifting and dragging again as often as you like. Slipping off the path doesn't end the trace, but you only make progress while you're on it."
      >
        <MirrorTraceGame />
      </ExerciseIntro>
    </div>
  );
}
