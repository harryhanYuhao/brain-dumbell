import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { PolyrhythmGame } from "./PolyrhythmGame";

export const metadata: Metadata = { title: "Polyrhythm" };

export default function PolyrhythmPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Polyrhythm"
        instructions="Tap two different beats at once: say, two taps with your left hand in the time your right hand taps three. Your hands want to fall into the same rhythm. Don't let them. Turn your sound on, then tap F with your left hand on the low clicks and J with your right on the high ones."
      >
        <PolyrhythmGame />
      </ExerciseIntro>
    </div>
  );
}
