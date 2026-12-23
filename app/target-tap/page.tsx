import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { TargetTapGame } from "./TargetTapGame";

export const metadata: Metadata = { title: "Target Tap" };

export default function TargetTapPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Target Tap"
        instructions="A ring of circles appears. Tap the blue one, and the next lights up across the ring: tap each as fast as you can while still hitting it. Use whatever you point with, a mouse, trackpad, pen or finger. Your score balances speed against accuracy, so neither rushing nor dawdling pays."
      >
        <TargetTapGame />
      </ExerciseIntro>
    </div>
  );
}
