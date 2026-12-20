import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { TowerGame } from "./TowerGame";

export const metadata: Metadata = { title: "Tower of London" };

export default function TowerPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Tower of London"
        instructions="Rearrange the coloured balls to match the goal. Move one ball at a time, only the top ball on a peg can move, and the pegs hold three, two and one ball. Every problem can be solved in the number of moves shown, so plan the whole route before you touch anything."
      >
        <TowerGame />
      </ExerciseIntro>
    </div>
  );
}
