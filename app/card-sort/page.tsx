import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { CardSortGame } from "./CardSortGame";

export const metadata: Metadata = { title: "Card Sort" };

export default function CardSortPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Card Sort"
        instructions="Put each card under one of the four key cards. It can match by colour, by shape or by number of shapes, but you aren't told which one counts: only whether each choice was right or wrong. Once you've found the rule, keep to it. After a run of right answers it changes without warning, and you'll have to find the new one."
      >
        <CardSortGame />
      </ExerciseIntro>
    </div>
  );
}
