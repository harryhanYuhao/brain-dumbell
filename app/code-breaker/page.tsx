import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { CodeBreakerGame } from "./CodeBreakerGame";

export const metadata: Metadata = { title: "Code Breaker" };

export default function CodeBreakerPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Code Breaker"
        instructions="Work out the hidden code of coloured pegs in as few guesses as you can. Every guess comes back with two counts and nothing else: how many pegs are the right colour in the right place, and how many are the right colour in the wrong place. Rule possibilities out and the code falls out on its own."
      >
        <CodeBreakerGame />
      </ExerciseIntro>
    </div>
  );
}
