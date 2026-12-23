import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { GemHuntGame } from "./GemHuntGame";

export const metadata: Metadata = { title: "Gem Hunt" };

export default function GemHuntPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Gem Hunt"
        instructions="A gem is hidden in one of the chests. Open chests one at a time until you find it; then the next gem is hidden. Every chest holds a gem exactly once, so a chest that has given up its gem will never have another. Find them all while opening as few chests twice as you can."
      >
        <GemHuntGame />
      </ExerciseIntro>
    </div>
  );
}
