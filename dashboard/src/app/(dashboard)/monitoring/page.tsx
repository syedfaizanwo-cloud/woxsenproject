import LiveOperations from "@/components/LiveOperations";
import DashboardPage from "./client-page";

export default function Page() {
  return <><div className="editorial-page"><DashboardPage /></div><details className="dashboard-page"><summary className="cursor-pointer">Gateway execution evidence</summary><LiveOperations page="monitoring" /></details></>;
}
