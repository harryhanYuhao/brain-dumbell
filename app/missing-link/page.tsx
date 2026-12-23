import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { MissingLinkGame } from "./MissingLinkGame";

export const metadata: Metadata = { title: "Missing Link" };

export default function MissingLinkPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Missing Link"
        instructions="Three words appear. Find the one word that makes a familiar compound or phrase with each of them, before or after: flower, glasses and burn all go with sun. Type it and it's accepted at once. If you're stuck, let your mind wander; these answers tend to arrive in a flash."
      >
        <MissingLinkGame />
      </ExerciseIntro>
    </div>
  );
}
