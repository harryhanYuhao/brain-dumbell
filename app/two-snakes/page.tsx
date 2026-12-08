import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { TwoSnakesGame } from "./TwoSnakesGame";

export const metadata: Metadata = { title: "Two Snakes" };

export default function TwoSnakesPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Two Snakes"
        instructions="Steer two snakes at once, one with each hand, each on its own board. Eat to grow, and don't let either one hit a wall or its own tail."
      >
        <TwoSnakesGame />
      </ExerciseIntro>
    </div>
  );
}
