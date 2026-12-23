import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { JuggleGame } from "./JuggleGame";

export const metadata: Metadata = { title: "Juggle" };

export default function JugglePage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Juggle"
        instructions="Each set alternates between a quick sum to check and a letter to remember. Say whether each sum is right, then hold on to the letter that follows it. At the end of the set, pick the letters out in the order you saw them. Sets get longer and shorter at random, so you never know when the recall is coming."
      >
        <JuggleGame />
      </ExerciseIntro>
    </div>
  );
}
