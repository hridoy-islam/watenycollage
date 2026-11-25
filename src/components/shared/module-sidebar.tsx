import * as React from 'react';
import { IconLayoutGrid, type Icon } from '@tabler/icons-react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NavMain } from './nav-main';
import { NavUser } from './nav-user';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader
} from '@/components/ui/sidebar';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip';

export interface ModuleNavItem {
  title: string;
  url?: string;
  icon?: Icon;
  items?: ModuleNavItem[];
  badge?: React.ReactNode;
}

interface ModuleSidebarProps extends React.ComponentProps<typeof Sidebar> {
  title: string;
  subtitle?: string;
  items: ModuleNavItem[];
  backHref?: string;
  backLabel?: string;
}

export function ModuleSidebar({
  title,
  subtitle,
  items,
  backHref = '/dashboard',
  backLabel = 'Dashboard',
  ...props
}: ModuleSidebarProps) {
  const { user } = useSelector((state: any) => state.auth);
  const navigate = useNavigate();
  const isAdmin = user?.role?.toLowerCase() === 'admin';

  const adminItems: ModuleNavItem[] = isAdmin
    ? [
        
      ]
    : [];

  return (
    <Sidebar
      collapsible="offcanvas"
      {...props}
      className="w-60 min-w-64 max-w-[64] border-r border-slate-200 bg-white shadow-sm"
    >
      <SidebarHeader className="flex h-14 items-start justify-start gap-2 border-b border-slate-200 px-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Button
                  size="icon"
                  aria-label={`Back to ${backLabel}`}
                  onClick={() => navigate(backHref)}
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
          
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-black">
              {title}
            </p>
            {subtitle && (
              <p className="truncate text-xs font-semibold text-black">{subtitle}</p>
            )}
          </div>
        </div>
        
      </SidebarHeader>

      <SidebarContent className="mt-1">
        <NavMain items={[...items, ...adminItems]} />
      </SidebarContent>

      <SidebarFooter className="border-t border-slate-200">
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}