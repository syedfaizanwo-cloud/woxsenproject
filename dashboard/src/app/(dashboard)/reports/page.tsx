import DashboardPage from "./client-page";
import LiveOperations from "@/components/LiveOperations";

export default function Page() {
  return <><div className="editorial-page"><DashboardPage /></div><LiveOperations page="reports" /></>;
}
