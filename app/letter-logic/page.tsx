import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { LetterLogicGame } from "./LetterLogicGame";

export const metadata: Metadata = { title: "Letter Logic" };

export default function LetterLogicPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Letter Logic"
        instructions="Each sentence says which of two letters comes first, and a pair of letters sits under it. Decide whether the pair fits the sentence: “A is followed by B” fits AB, but not BA. Answer as many as you can before time runs out. A wrong answer cancels a right one, so don't guess."
      >
        <LetterLogicGame />
      </ExerciseIntro>
    </div>
  );
}
