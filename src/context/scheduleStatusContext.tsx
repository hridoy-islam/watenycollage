import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode
} from 'react';
import axiosInstance from '@/lib/axios';

export interface HRStatus {
  passport: number;
  visa: number;
  dbs: number;
  immigration: number;
  appraisal: number;
  rtw: number;
  spot: number;
  supervision: number;
  training: number;
  // induction: number;
  disciplinary: number;
  qa: number;
  holidays: number;
  employeeDocument: number;
  meeting: number;
  policy: number;
  healthAndSafety: number;
}

interface HRScheduleStatusContextType {
  status: HRStatus;
  loading: boolean;
  refetchStatus: () => Promise<void>;
}

const defaultStatus: HRStatus = {
  passport: 0,
  visa: 0,
  dbs: 0,
  immigration: 0,
  appraisal: 0,
  rtw: 0,
  spot: 0,
  supervision: 0,
  training: 0,
  // induction: 0,
  disciplinary: 0,
  qa: 0,
  holidays: 0,
  employeeDocument: 0,
  meeting: 0,
  policy: 0,
  healthAndSafety: 0
};

const HRScheduleStatusContext = createContext<
  HRScheduleStatusContextType | undefined
>(undefined);

export const ScheduleStatusProvider = ({
  children
}: {
  children: ReactNode;
}) => {
  const [status, setStatus] = useState<HRStatus>(defaultStatus);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(`/schedule-status`);
      if (response.data?.data) {
        setStatus(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch schedule status:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const value = {
    status,
    loading,
    refetchStatus: fetchStatus
  };

  return (
    <HRScheduleStatusContext.Provider value={value}>
      {children}
    </HRScheduleStatusContext.Provider>
  );
};

export const useScheduleStatus = () => {
  const context = useContext(HRScheduleStatusContext);
  if (context === undefined) {
    throw new Error(
      'useScheduleStatus must be used within a ScheduleStatusProvider'
    );
  }
  return context;
};