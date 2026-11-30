import { Toaster } from '@/components/ui/toaster';
import { SidebarInset, SidebarProvider } from '../ui/sidebar';
import { HrSidebar } from '../shared/hr-sidebar';
import { SiteHeader } from '../shared/site-header';
import { ScheduleStatusProvider } from '@/context/scheduleStatusContext';
import AutoLogout from '../shared/auto-logout';

export default function HRLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider
      style={
        {
          '--sidebar-width': 'calc(var(--spacing) * 72)',
          '--header-height': 'calc(var(--spacing) * 12)'
        } as React.CSSProperties
      }
    >
      {/* One provider for the sidebar badges and the pages, so a page that
          calls refetchStatus() updates the counts the sidebar shows. */}
      <AutoLogout inactivityLimit={30 * 60 * 1000} />
      <ScheduleStatusProvider>
        <div className="flex h-full w-full bg-gray-100">
          <HrSidebar />
          <SidebarInset className="flex w-full  flex-col overflow-auto bg-white  md:ml-64 md:shadow-md">
            <div className="md:hidden">
              <SiteHeader />
            </div>
            <main className="w-full p-4 md:p-6 ">{children}</main>
          </SidebarInset>
        </div>
      </ScheduleStatusProvider>

      <Toaster />
    </SidebarProvider>
  );
}