import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Nav } from "@/components/ui/Nav";
import { ToastProvider } from "@/components/ui/Toast";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/");

  return (
    <ToastProvider>
      <div className="flex min-h-screen">
        <Nav userName={session.user.name} userImage={session.user.image} />
        {/* main: offset for desktop sidebar, add bottom padding for mobile nav */}
        <main className="flex-1 md:ml-56 pb-20 md:pb-0 min-h-screen">
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
