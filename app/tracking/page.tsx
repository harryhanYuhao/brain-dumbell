import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { TrackingGame } from "./TrackingGame";

export const metadata: Metadata = { title: "Object Tracking" };

export default function TrackingPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Object Tracking"
        instructions="A few dots light up blue, then they all turn grey and start moving. Follow the blue ones with your eyes and your attention, then tap them when the dots stop. Find them all and the next level is faster. Miss and you lose one of three lives."
      >
        <TrackingGame />
      </ExerciseIntro>
    </div>
  );
}
