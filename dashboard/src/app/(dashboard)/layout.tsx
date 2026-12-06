import Sidebar from "@/components/Sidebar";
import AuthGuard from "@/components/AuthGuard";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AuthGuard>
      <div className="dashboard-shell flex min-h-screen">
        <Sidebar />
        <main className="dashboard-content min-w-0 flex-1">
          {children}
        </main>
      </div>
    </AuthGuard>
  );
}
