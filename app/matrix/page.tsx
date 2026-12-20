import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { MatrixGame } from "./MatrixGame";

export const metadata: Metadata = { title: "Matrix Logic" };

export default function MatrixPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Matrix Logic"
        instructions="Every row of the grid follows the same hidden rules: the number of shapes climbs, the shade cycles, two counts add up. Work out the rules and fill in the missing piece. Rounds start with a single rule and end with four at once, and there's no clock."
      >
        <MatrixGame />
      </ExerciseIntro>
    </div>
  );
}
