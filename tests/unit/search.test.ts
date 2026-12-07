import { describe, expect, it } from "vitest";
import { expand, matchesQuery, sharesKeyword } from "@/lib/domain/search";
import { guessCategory } from "@/lib/domain/categorize";
import { SYNONYMS } from "../../prisma/seed/data";

const synonyms = SYNONYMS.map(([term, means]) => ({ term, means }));

describe("Swahili synonym search", () => {
  it.each([
    ["kitanda", "Bed 5x6 with mattress"],
    ["meza", "6-seater dining table"],
    ["friji", "Double-door fridge"],
    ["jiko", "Two-burner gas cooker"],
    ["viti", "Office chair"],
  ])("%s finds %s", (query, name) => expect(matchesQuery(name, query, synonyms)).toBe(true));

  it("works from English to a Swahili name too", () => {
    expect(matchesQuery("Kitanda cha mbao", "bed", synonyms)).toBe(true);
  });
  it("links words that share a meaning", () => {
    expect(expand("friji", synonyms)).toEqual(expect.arrayContaining(["fridge", "jokofu", "refrigerator"]));
  });
  it("needs every word, ignoring filler and plurals", () => {
    expect(matchesQuery("Study desk with drawers", "a study desk", synonyms)).toBe(true);
    expect(matchesQuery("Coffee table", "dining table", synonyms)).toBe(false);
    expect(matchesQuery("Wooden stools", "stool", synonyms)).toBe(true);
  });
  it("does not match unrelated words", () => {
    expect(matchesQuery("Double-door fridge", "kitanda", synonyms)).toBe(false);
    expect(sharesKeyword("3-seater sofa", "6-seater dining table", synonyms)).toBe(false);
  });
  it("suggests a category from the name", () => {
    expect(guessCategory("TV stand")).toBe("electronics");
    expect(guessCategory("Study desk")).toBe("furniture");
    expect(guessCategory("Kitanda 4x6")).toBe("beds-mattresses");
    expect(guessCategory("Something odd")).toBeNull();
  });
});
