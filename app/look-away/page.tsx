import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { LookAwayGame } from "./LookAwayGame";

export const metadata: Metadata = { title: "Look Away" };

export default function LookAwayPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Look Away"
        instructions="Keep your eyes on the cross. A small square will flash on one side: look the other way, fast. A tiny arrow appears there for a split second before it's covered. Say which way it pointed with the ← ↑ → keys or buttons. Your eyes will want to jump to the flash; don't let them."
      >
        <LookAwayGame />
      </ExerciseIntro>
    </div>
  );
}
