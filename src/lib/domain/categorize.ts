import { tokens } from "./search";

/** Suggests a category from the item name, so sellers rarely need to pick one. */
const HINTS: Record<string, string> = {
  furniture: "sofa couch table meza chair kiti stool cabinet wardrobe kabati shelf desk dresser seat",
  "beds-mattresses": "bed kitanda mattress godoro bunk crib pillow duvet",
  kitchen: "pot sufuria pan plate cup utensil blender cooker jiko gas cylinder kettle thermos dispenser",
  appliances: "fridge friji freezer microwave washing machine iron heater fan oven",
  electronics: "tv television radio speaker laptop computer monitor router decoder woofer phone",
  "home-decor": "curtain pazia carpet zulia rug mirror kioo lamp clock painting vase decor",
  plants: "plant mmea flower maua succulent fern",
  "baby-kids": "baby toy stroller pram cot kid child",
  "books-study": "book kitabu textbook novel stationery notebook",
  outdoor: "bicycle baiskeli tent grill hose garden ladder bench",
};

export function guessCategory(name: string): string | null {
  const words = tokens(name);
  // Later words usually name the thing: "TV stand", "study desk".
  for (const word of [...words].reverse())
    for (const [slug, hints] of Object.entries(HINTS)) if (tokens(hints).includes(word)) return slug;
  return null;
}
