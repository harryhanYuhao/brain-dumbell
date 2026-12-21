import type { Metadata } from "next";
import { ExerciseIntro } from "../components/SetupCard";
import { ShoppingListGame } from "./ShoppingListGame";

export const metadata: Metadata = { title: "Shopping List" };

export default function ShoppingListPage() {
  return (
    <div className="flex flex-col gap-8">
      <ExerciseIntro
        title="Shopping List"
        instructions="Grocery items appear one at a time, each for a moment, and you have to hold them in mind. Then every item you saw appears in a grid mixed with items you never saw: pick exactly as many of them as there were words in the list. Choose carefully — pick something that wasn't there and it uses up one of your picks."
      >
        <ShoppingListGame />
      </ExerciseIntro>
    </div>
  );
}
