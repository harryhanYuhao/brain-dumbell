import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { ReactionGame } from "./ReactionGame";

export const metadata: Metadata = { title: "Reaction Time" };

export default function ReactionPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Reaction Time"
        instructions="The panel starts green. After a random delay it turns red — click (or press Space) as fast as you can. Click while it's still green and that round doesn't count — click again to retry it. Five rounds, then you'll see your average."
      >
        <ReactionGame />
      </ExerciseIntro>
    </div>
  );
}
