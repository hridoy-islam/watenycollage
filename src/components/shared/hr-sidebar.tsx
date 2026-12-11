import * as React from 'react';
import {
  IconDashboard,
  IconUsersGroup,
  IconGrid3x3,
  IconFileCheck,
  IconId,
  IconWorld,
  IconShieldCheck,
  IconUserShield,
  IconAward,
  IconUsers,
  IconSettings,
  IconBuilding,
  IconTag,
  IconBook,
  IconHeartbeat,
  IconCalendar,
  // IconUserPlus,
  IconGavel,
  IconClipboardCheck,
  IconZoomCheck,
  IconEye,
  IconCalendarTime,
  IconCalendarStats,
  IconCalendarEvent,
  IconCalendarStar,
  IconBeach
} from '@tabler/icons-react';
import { useScheduleStatus } from '@/context/scheduleStatusContext';
import { ModuleSidebar, type ModuleNavItem } from './module-sidebar';
import { Sidebar } from '@/components/ui/sidebar';
import { CheckIcon, FileCheck } from 'lucide-react';
import { useEmployeeAccess } from '@/routes/hooks/use-employee-access';

const data: { navMain: ModuleNavItem[] } = {
  navMain: [
    {
      title: 'Dashboard',
      url: '/dashboard/hr',
      icon: IconDashboard
    },
    {
      title: 'Employee',
      url: '/dashboard/hr/employee',
      icon: IconUsers
    },
    {
      title: 'Attendance',
      url: '/dashboard/hr/attendance',
      icon: IconCalendar
    },
    // {
    //   title: 'Planned Rota',
    //   url: '/dashboard/hr/planned-rota',
    //   icon: IconCalendarStats
    // },
    // {
    //   title: 'Rota',
    //   url: '/dashboard/hr/rota',
    //   icon: IconCalendarTime
    // },
    {
      title: 'Leave Approval',
      url: '/dashboard/hr/leave-approval',
      icon: IconCalendarEvent
    },
    {
      title: 'Employee Matrix',
      url: '/dashboard/hr/employee-matrix',
      icon: IconGrid3x3
    },
    {
      title: 'Right to Work',
      url: '/dashboard/hr/expiry/rtw',
      icon: IconFileCheck
    },
    {
      title: 'Passport',
      url: '/dashboard/hr/expiry/passport',
      icon: IconId
    },
    {
      title: 'Visa',
      url: '/dashboard/hr/expiry/visa',
      icon: IconWorld
    },
    {
      title: 'Immigration',
      url: '/dashboard/hr/expiry/immigration',
      icon: IconUserShield
    },
    {
      title: 'Appraisal',
      url: '/dashboard/hr/expiry/appraisal',
      icon: IconAward
    },
    {
      title: 'DBS',
      url: '/dashboard/hr/expiry/dbs',
      icon: IconShieldCheck
    },
    {
      title: 'Training',
      url: '/dashboard/hr/expiry/training',
      icon: IconBook
    },

    // {
      // title: 'Induction',
      // url: '/dashboard/hr/expiry/induction',
      // icon: IconUserPlus
    // },
    {
      title: 'Disciplinary',
      url: '/dashboard/hr/expiry/disciplinary',
      icon: IconGavel
    },
    {
      title: 'Quality Assurance',
      url: '/dashboard/hr/expiry/qa',
      icon: IconClipboardCheck
    },
    {
      title: 'Spot Check',
      url: '/dashboard/hr/expiry/spot-check',
      icon: IconZoomCheck
    },
    {
      title: 'Supervision',
      url: '/dashboard/hr/expiry/supervision',
      icon: IconEye
    },
    {
      title: 'Required Documents',
      url: '/dashboard/hr/expiry/required-documents',
      icon: IconFileCheck
    },
    {
      title: 'Settings',
      icon: IconSettings,
      items: [
        {
          title: 'Department',
          url: '/dashboard/hr/settings/department',
          icon: IconBuilding
        },
        {
          title: 'Designation',
          url: '/dashboard/hr/settings/designation',
          icon: IconTag
        },
        {
          title: 'Schedule Check',
          url: '/dashboard/hr/settings/schedule-check',
          icon: FileCheck 
        },
        {
          title: 'Training',
          url: '/dashboard/hr/settings/training',
          icon: IconBook
        },
        {
          title: 'Manage Holiday',
          url: '/dashboard/hr/settings/manage-holiday',
          icon: IconBeach
        },
        {
          title: 'Bank Holiday',
          url: '/dashboard/hr/settings/bank-holiday',
          icon: IconCalendarStar
        },
        {
          title: 'Attendance Account',
          url: '/dashboard/hr/settings/attendance-account',
          icon: IconUsersGroup
        }
      ]
    }
  ]
};

function HrSidebarContent({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { status } = useScheduleStatus();
  const { filterNavItems } = useEmployeeAccess();

  const badgeStyle = 'inline-flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold h-4 w-4 ml-2';

  const navMain = React.useMemo(() => {
    return data.navMain.map((item) => {
      let badge: React.ReactNode = null;
      const titleLower = item.title.toLowerCase();
      if (titleLower === 'right to work' && status) badge = status.rtw ? <span className={badgeStyle}>{status.rtw}</span> : null;
      else if (titleLower === 'passport' && status) badge = status.passport ? <span className={badgeStyle}>{status.passport}</span> : null;
      else if (titleLower === 'visa' && status) badge = status.visa ? <span className={badgeStyle}>{status.visa}</span> : null;
      else if (titleLower === 'immigration' && status) badge = status.immigration ? <span className={badgeStyle}>{status.immigration}</span> : null;
      else if (titleLower === 'appraisal' && status) badge = status.appraisal ? <span className={badgeStyle}>{status.appraisal}</span> : null;
      else if (titleLower === 'dbs' && status) badge = status.dbs ? <span className={badgeStyle}>{status.dbs}</span> : null;
      else if (titleLower === 'training' && status) badge = status.training ? <span className={badgeStyle}>{status.training}</span> : null;
      // else if (titleLower === 'induction' && status) badge = status.induction ? <span className={badgeStyle}>{status.induction}</span> : null;
      else if (titleLower === 'disciplinary' && status) badge = status.disciplinary ? <span className={badgeStyle}>{status.disciplinary}</span> : null;
      else if (titleLower === 'quality assurance' && status) badge = status.qa ? <span className={badgeStyle}>{status.qa}</span> : null;
      else if (titleLower === 'spot check' && status) badge = status.spot ? <span className={badgeStyle}>{status.spot}</span> : null;
      else if (titleLower === 'supervision' && status) badge = status.supervision ? <span className={badgeStyle}>{status.supervision}</span> : null;
      else if (titleLower === 'required documents' && status) badge = status.employeeDocument ? <span className={badgeStyle}>{status.employeeDocument}</span> : null;
      return { ...item, badge };
    });
  }, [status]);

  const filteredNavMain = React.useMemo(() => {
    return filterNavItems(navMain);
  }, [navMain, filterNavItems]);

  return (
    <ModuleSidebar
      title="Medicare Link"
      subtitle="HR"
      items={filteredNavMain}
      backHref="/dashboard"
      backLabel="Dashboard"
      {...props}
    />
  );
}

// Reads the ScheduleStatusProvider in HRLayout - the same one the pages
// refetch - so the badges follow changes made on any HR page.
export function HrSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return <HrSidebarContent {...props} />;
}