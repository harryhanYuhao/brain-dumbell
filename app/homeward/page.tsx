import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { HomewardGame } from "./HomewardGame";

export const metadata: Metadata = { title: "Homeward" };

export default function HomewardPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Homeward"
        instructions="You set off from home across an open field with nothing to steer by, seeing what's in front of you as you walk and turn. When you stop, point back home. Keep track as you go: count the turns, feel how far each stretch is, and imagine home behind you."
      >
        <HomewardGame />
      </ExerciseIntro>
    </div>
  );
}
