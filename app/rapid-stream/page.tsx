import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { RapidStreamGame } from "./RapidStreamGame";

export const metadata: Metadata = { title: "Rapid Stream" };

export default function RapidStreamPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Rapid Stream"
        instructions="Letters flash up one after another, about ten a second, and two of them are digits. Catch both. It sounds easy until the second digit comes a moment after the first: that's the attentional blink, and the results show how deep yours is."
      >
        <RapidStreamGame />
      </ExerciseIntro>
    </div>
  );
}
