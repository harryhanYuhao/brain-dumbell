import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { FoldingGame } from "./FoldingGame";

export const metadata: Metadata = { title: "Fold & Punch" };

export default function PaperFoldingPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Fold & Punch"
        instructions="A square of paper is folded, then a hole is punched through every layer. Picture it opened out again and mark where all the holes are. The paper is never turned over or around, and there's no clock: follow the folds in your head."
      >
        <FoldingGame />
      </ExerciseIntro>
    </div>
  );
}
