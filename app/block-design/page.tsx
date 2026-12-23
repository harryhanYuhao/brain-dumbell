import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { BlockDesignGame } from "./BlockDesignGame";

export const metadata: Metadata = { title: "Block Design" };

export default function BlockDesignPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Block Design"
        instructions="Copy the red and white pattern with blocks. Each block is all white, all red, or split corner to corner. Pick a face below, then tap a square in your grid to lay it there. Fill every square to match the pattern and the next design appears. Work it out block by block; your score is the total time."
      >
        <BlockDesignGame />
      </ExerciseIntro>
    </div>
  );
}
