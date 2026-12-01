import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { CalculationGame } from "./CalculationGame";

export const metadata: Metadata = { title: "Quick Maths" };

export default function CalculationPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Quick Maths"
        instructions="Solve as many questions as you can before the clock runs out. Open Settings to choose the size of the numbers, which operations to use, the number type and the time limit."
      >
        <CalculationGame />
      </ExerciseIntro>
    </div>
  );
}
