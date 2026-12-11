import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar';
import { Power } from 'lucide-react';
import axiosInstance from '@/lib/axios';
import { useDispatch } from 'react-redux';
import { AppDispatch } from '@/redux/store';
import { useNavigate } from 'react-router-dom';
import { logout } from '@/redux/features/authSlice';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip';

export function NavUser({
  user
}: {
  user: {
    _id?: string;
    name?: string;
    email?: string;
    // The email they sign in with, when it is not `email`.
    loginEmail?: string;
    image?: string;
  };
}) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const handleLogout = async () => {
    // try {
    //   await axiosInstance.post('/attendance/clock-event', {
    //     userType: 'employee',
    //     actionType: 'clock_out',
    //     userId: user?._id,
    //   });
    // } catch (e) {
    //   console.error('Error clocking out:', e);
    // }
    await dispatch(logout());
    navigate('/');
  };
  // const { user } = useSelector((state: any) => state.auth);
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div>
          <SidebarMenuButton
            size="lg"
            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          >
       <Avatar className="h-8 w-8 rounded-lg grayscale">
  <AvatarImage src={user?.image} alt={user?.name} />
  <AvatarFallback className="rounded-lg">
    {user?.name?.charAt(0).toUpperCase()}
  </AvatarFallback>
</Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium text-slate-900">
                {user?.name || 'User'}
              </span>
              <span className="truncate text-xs text-slate-500">
                {user?.loginEmail || user?.email}
              </span>
            </div>
            <div className="ml-auto flex items-center gap-2 p-1">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div
                      onClick={handleLogout}
                      className="flex cursor-pointer items-center rounded-md p-2 hover:bg-medicareLink/20"
                    >
                      <div className="flex flex-row items-center justify-center gap-1">
                        <Power className="h-4 w-4" />
                      </div>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="text-xs">Logout</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </SidebarMenuButton>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
