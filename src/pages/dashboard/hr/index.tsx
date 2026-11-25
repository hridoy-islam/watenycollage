import { useState, useEffect } from 'react';
import {
  Users,
  FileCheck,
  Globe,
  Award,
  ShieldCheck,
  BookOpen,
  UserCheck,
  GraduationCap,

  // UserPlus,
  Gavel,
  ClipboardCheck,
  Crosshair,
  Eye,
  Activity
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '@/lib/axios';
import { useScheduleStatus } from '@/context/scheduleStatusContext';

/**
 * Light tints for the cards. Written out in full rather than built from the
 * colour name, because Tailwind only ships the classes it can see in source.
 */
const TONES: Record<string, { card: string; icon: string; value: string }> = {
  amber: {
    card: 'border-amber-200 bg-amber-50/80 hover:border-amber-300',
    icon: 'bg-amber-100 text-amber-700',
    value: 'text-amber-700'
  },
  blue: {
    card: 'border-blue-200 bg-blue-50/80 hover:border-blue-300',
    icon: 'bg-blue-100 text-blue-700',
    value: 'text-blue-700'
  },
  cyan: {
    card: 'border-cyan-200 bg-cyan-50/80 hover:border-cyan-300',
    icon: 'bg-cyan-100 text-cyan-700',
    value: 'text-cyan-700'
  },
  emerald: {
    card: 'border-emerald-200 bg-emerald-50/80 hover:border-emerald-300',
    icon: 'bg-emerald-100 text-emerald-700',
    value: 'text-emerald-700'
  },
  indigo: {
    card: 'border-indigo-200 bg-indigo-50/80 hover:border-indigo-300',
    icon: 'bg-indigo-100 text-indigo-700',
    value: 'text-indigo-700'
  },
  lime: {
    card: 'border-lime-200 bg-lime-50/80 hover:border-lime-300',
    icon: 'bg-lime-100 text-lime-700',
    value: 'text-lime-700'
  },
  orange: {
    card: 'border-orange-200 bg-orange-50/80 hover:border-orange-300',
    icon: 'bg-orange-100 text-orange-700',
    value: 'text-orange-700'
  },
  pink: {
    card: 'border-pink-200 bg-pink-50/80 hover:border-pink-300',
    icon: 'bg-pink-100 text-pink-700',
    value: 'text-pink-700'
  },
  purple: {
    card: 'border-purple-200 bg-purple-50/80 hover:border-purple-300',
    icon: 'bg-purple-100 text-purple-700',
    value: 'text-purple-700'
  },
  red: {
    card: 'border-red-200 bg-red-50/80 hover:border-red-300',
    icon: 'bg-red-100 text-red-700',
    value: 'text-red-700'
  },
  sky: {
    card: 'border-sky-200 bg-sky-50/80 hover:border-sky-300',
    icon: 'bg-sky-100 text-sky-700',
    value: 'text-sky-700'
  },
  teal: {
    card: 'border-teal-200 bg-teal-50/80 hover:border-teal-300',
    icon: 'bg-teal-100 text-teal-700',
    value: 'text-teal-700'
  },
  violet: {
    card: 'border-violet-200 bg-violet-50/80 hover:border-violet-300',
    icon: 'bg-violet-100 text-violet-700',
    value: 'text-violet-700'
  },
};

const HrDashboard = () => {
  const [loadingEmployees, setLoadingEmployees] = useState(true);
  const [totalEmployees, setTotalEmployees] = useState(0);
  // Job applications nobody has opened yet. Unlike the expiry counters this
  // one is a queue that empties as HR works through it, not a standing figure.
  // Today's attendance against each employee's working pattern.
  const [liveStaff, setLiveStaff] = useState<{
    present: number;
    late: number;
    absent: number;
    expected: number;
  } | null>(null);
  const navigate = useNavigate();

  const { status, loading: loadingStats, refetchStatus } = useScheduleStatus();

  useEffect(() => {
    const fetchEmployees = async () => {
      setLoadingEmployees(true);
      try {
        const response = await axiosInstance.get('/users', {
          params: {
            role: 'employee',
            limit: '1'
          }
        });

        const total =
          response.data.data?.meta?.total ||
          response.data.data?.result?.length ||
          0;
        setTotalEmployees(total);
      } catch (error) {
        console.error('Failed to fetch employee data:', error);
        setTotalEmployees(0);
      } finally {
        setLoadingEmployees(false);
      }
    };

    const fetchLiveStaff = async () => {
      try {
        const response = await axiosInstance.get('/attendance/live-status');
        setLiveStaff(response.data?.data?.summary || null);
      } catch (error) {
        console.error('Failed to fetch live staff status:', error);
        setLiveStaff(null);
      }
    };

    fetchEmployees();
    fetchLiveStaff();
    refetchStatus();
  }, [refetchStatus]);

  const getSubText = (count: number) =>
    count > 0 ? `${count} Pending Action(s)` : 'All Valid';

  const dashboardCards = [
    {
      title: 'TOTAL EMPLOYEES',
      main: loadingEmployees ? '...' : totalEmployees,
      sub: 'View All',
      icon: <Users className="h-6 w-6" />,
      tone: 'blue',
      onClick: () => navigate('/dashboard/hr/employee'),
      functional: true,
      isWarning: false
    },
    {
      title: 'LIVE STAFF UPDATE',
      // Each count carries its own label, so no number has to be guessed at.
      main: liveStaff ? (
        <span className="flex gap-3 text-base">
          <span className="text-emerald-700">
            {liveStaff.present}{' '}
            <span className="text-xs font-medium">Present</span>
          </span>
          <span className="text-amber-600">
            {liveStaff.late} <span className="text-xs font-medium">Late</span>
          </span>
          <span className="text-red-600">
            {liveStaff.absent}{' '}
            <span className="text-xs font-medium">Absent</span>
          </span>
        </span>
      ) : (
        '...'
      ),
      sub: "View today's attendance",
      icon: <Activity className="h-6 w-6" />,
      tone: 'teal',
      onClick: () => navigate('/dashboard/hr/live-staff'),
      functional: true,
      isWarning: !!liveStaff && liveStaff.absent > 0
    },
    {
      title: 'PASSPORT CHECK',
      main: loadingStats ? '...' : status.passport,
      sub: getSubText(status.passport),
      icon: <BookOpen className="h-6 w-6" />,
      tone: 'red',
      onClick: () => navigate('/dashboard/hr/expiry/passport'),
      functional: true,
      isWarning: status.passport > 0
    },
    {
      title: 'RTW',
      main: loadingStats ? '...' : status.rtw,
      sub: getSubText(status.rtw),
      icon: <FileCheck className="h-6 w-6" />,
      onClick: () => navigate('/dashboard/hr/expiry/rtw'),
      tone: 'purple',
      functional: true,
      isWarning: status.rtw > 0
    },
    {
      title: 'VISA CHECK',
      main: loadingStats ? '...' : status.visa,
      sub: getSubText(status.visa),
      icon: <Globe className="h-6 w-6" />,
      onClick: () => navigate('/dashboard/hr/expiry/visa'),
      tone: 'emerald',
      functional: true,
      isWarning: status.visa > 0
    },
    {
      title: 'DBS CHECK',
      main: loadingStats ? '...' : status.dbs,
      sub: getSubText(status.dbs),
      icon: <ShieldCheck className="h-6 w-6" />,
      onClick: () => navigate('/dashboard/hr/expiry/dbs'),
      tone: 'indigo',
      functional: true,
      isWarning: status.dbs > 0
    },
    {
      title: 'IMMIGRATION',
      main: loadingStats ? '...' : status.immigration,
      sub: getSubText(status.immigration),
      icon: <UserCheck className="h-6 w-6" />,
      onClick: () => navigate('/dashboard/hr/expiry/immigration'),
      tone: 'pink',
      functional: true,
      isWarning: status.immigration > 0
    },
    {
      title: 'APPRAISAL',
      main: loadingStats ? '...' : status.appraisal,
      sub: getSubText(status.appraisal),
      icon: <Award className="h-6 w-6" />,
      tone: 'orange',
      onClick: () => navigate('/dashboard/hr/expiry/appraisal'),
      functional: true,
      isWarning: status.appraisal > 0
    },
    {
      title: 'TRAINING',
      main: loadingStats ? '...' : status.training,
      sub: getSubText(status.training),
      icon: <GraduationCap className="h-6 w-6" />,
      tone: 'cyan',
      onClick: () => navigate('/dashboard/hr/expiry/training'),
      functional: true,
      isWarning: status.training > 0
    },
   
    // {
      // title: 'INDUCTION',
      // main: loadingStats ? '...' : status.induction,
      // sub: getSubText(status.induction),
      // icon: <UserPlus className="h-6 w-6" />,
      // tone: 'lime',
      // onClick: () => navigate('/dashboard/hr/expiry/induction'),
      // functional: true,
      // isWarning: status.induction > 0
    // },
    {
      title: 'DISCIPLINARY',
      main: loadingStats ? '...' : status.disciplinary,
      sub: getSubText(status.disciplinary),
      icon: <Gavel className="h-6 w-6" />,
      tone: 'red',
      onClick: () => navigate('/dashboard/hr/expiry/disciplinary'),
      functional: true,
      isWarning: status.disciplinary > 0
    },
    {
      title: 'QA CHECK',
      main: loadingStats ? '...' : status.qa,
      sub: getSubText(status.qa),
      icon: <ClipboardCheck className="h-6 w-6" />,
      tone: 'violet',
      onClick: () => navigate('/dashboard/hr/expiry/qa'),
      functional: true,
      isWarning: status.qa > 0
    },
    {
      title: 'SPOT CHECK',
      main: loadingStats ? '...' : status.spot,
      sub: getSubText(status.spot),
      icon: <Crosshair className="h-6 w-6" />,
      tone: 'teal',
      onClick: () => navigate('/dashboard/hr/expiry/spot-check'),
      functional: true,
      isWarning: status.spot > 0
    },
    {
      title: 'SUPERVISION',
      main: loadingStats ? '...' : status.supervision,
      sub: getSubText(status.supervision),
      icon: <Eye className="h-6 w-6" />,
      tone: 'sky',
      onClick: () => navigate('/dashboard/hr/expiry/supervision'),
      functional: true,
      isWarning: status.supervision > 0
    },
    {
      title: 'REQUIRED DOCUMENT',
      main: loadingStats ? '...' : status.employeeDocument,
      sub: getSubText(status.employeeDocument),
      icon: <FileCheck className="h-6 w-6" />,
      tone: 'amber',
      onClick: () => navigate('/dashboard/hr/expiry/required-documents'),
      functional: true,
      isWarning: status.employeeDocument > 0
    }

  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {dashboardCards.map((card, idx) => {
        const tone = TONES[card.tone] || TONES.blue;
        return (
          <div
            key={idx}
            onClick={card.functional ? card.onClick : undefined}
            className={`rounded-xl border p-4 shadow-sm transition-all duration-300 ${tone.card} ${
              card.functional
                ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md'
                : 'cursor-default'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className={`rounded-lg p-3 ${tone.icon}`}>{card.icon}</div>
              <div className="flex flex-col">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-black">
                  {card.title}
                </h3>
                <p className={`mt-1 text-2xl font-bold tracking-tight ${tone.value}`}>
                  {card.main}
                </p>
                <p
                  className={`mt-0.5 text-xs font-medium ${
                    card.isWarning ? 'text-red-600' : 'text-black'
                  }`}
                >
                  {card.sub}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default HrDashboard;