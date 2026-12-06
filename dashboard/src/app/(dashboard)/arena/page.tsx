import ArenaExperience from "./experience";

export default async function Page({ searchParams }: { searchParams: Promise<{ scenario?: string | string[] }> }) {
  const { scenario } = await searchParams;
  return <ArenaExperience initialScenario={typeof scenario === "string" ? scenario : undefined} />;
}
