import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { HiddenPatternGame } from "./HiddenPatternGame";

export const metadata: Metadata = { title: "Hidden Pattern" };

export default function HiddenPatternPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Hidden Pattern"
        instructions="One of four lamps lights up at a time: press its key (D F J K) as fast as you can, and keep going. That's all you have to do. At the end you'll find out what your fingers were learning while you weren't looking."
      >
        <HiddenPatternGame />
      </ExerciseIntro>
    </div>
  );
}
