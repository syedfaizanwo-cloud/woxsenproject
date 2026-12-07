import DashboardPage from "./client-page";
import ArenaExperience from "../arena/experience";
import { Incidents } from "@/components/LiveOperations";

export default function Page() {
  return <><ArenaExperience architecture /><div className="editorial-page"><DashboardPage /></div><div className="dashboard-page"><Incidents /></div></>;
}
