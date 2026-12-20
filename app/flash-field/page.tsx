import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { FlashFieldGame } from "./FlashFieldGame";

export const metadata: Metadata = { title: "Flash Field" };

export default function FlashFieldPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Flash Field"
        instructions="Keep your eyes on the centre. A ring with a gap in it flashes there, and at the same moment a star flashes somewhere out at the edge. Then say which way the gap faced and where the star was. Get both right and the next flash is shorter; your score is the shortest flash you can handle."
      >
        <FlashFieldGame />
      </ExerciseIntro>
    </div>
  );
}
