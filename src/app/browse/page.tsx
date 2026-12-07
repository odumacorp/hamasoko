import { BrowsePage, type Query } from "@/components/browse-page";

export const metadata = { title: "Find items" };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <BrowsePage query={await searchParams} view="list" />;
}
