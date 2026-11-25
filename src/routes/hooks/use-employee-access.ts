import { useState, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import axiosInstance from '@/lib/axios';

export type ModuleKey = 'hr' | 'sms' | 'accounts' | 'accessControl' | 'template' | 'manager';

export interface DesignationItemPermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export interface DesignationModulePermission {
  enabled: boolean;
  items?: Record<string, DesignationItemPermission>;
}

/* Module → sub-items mapping (matches backend Designation model) */
const moduleItemNames: Record<ModuleKey, string[]> = {
  hr: [
    'dashboard', 'employee', 'attendance', 'employeeMatrix', 'rightToWork',
    'passport', 'visa', 'immigration', 'appraisal', 'dbs', 'training',
    'induction', 'disciplinary', 'qualityAssurance', 'spotCheck',
    'supervision', 'requiredDocuments', 'leaveApproval', 'jobs', 'employeeNote',
    'jobApplicantNote', 'settings',
  ],
  sms: [
    'dashboard', 'campus', 'intake', 'awardingBody', 'courseCategory',
    'courseManagement', 'teacherCourse', 'studentAttendance', 'assignmentManagement',
    'studentAssignment', 'agent', 'student', 'studentNote', 'studentFlag',
    'supportTicket', 'applicationStatus', 'applicantNote', 'admission', 'settings',
  ],
  accounts: ['dashboard', 'remit', 'studentFee', 'methods'],
  accessControl: ['moduleAccess'],
  template: ['template'],
  manager: ['classAttendance'],
};

/**
 * useEmployeeAccess
 *
 * Only applies when user.role === 'employee'.
 * - Selects user.designationId (array) from Redux auth state.
 * - Fetches each Designation by ID.
 * - Aggregates permissions with OR logic:
 *     • If any designation has module.enabled = true → module is enabled.
 *     • If any designation grants view/create/edit/delete = true → action is allowed.
 * - Admin (user.role === 'admin') bypasses everything (full access).
 *
 * Returned helpers:
 *   • isModuleEnabled(mod)     – should the module appear at all?
 *   • canViewItem(mod, item)   – show in nav / page (view access)
 *   • canCreate(mod, item)     – show Create button
 *   • canEdit(mod, item)       – show Edit button
 *   • canDelete(mod, item)     – show Delete button
 *   • getAllowedModules()      – list of enabled ModuleKeys
 *   • filterNavItems(items)     – filter a nav array by URL/module mapping
 */
export const useEmployeeAccess = () => {
  const { user } = useSelector((state: any) => state.auth);
  const [designations, setDesignations] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  /**
   * True once the designations have been resolved - `loading` alone starts out
   * false, so a page guard reading it on the first render would refuse access
   * before the permissions have even been asked for.
   */
  const [ready, setReady] = useState<boolean>(false);

  /* ---------------------------------------------------------------
     Fetch designations when employee has a designationId array
     --------------------------------------------------------------- */
  const userRole = user?.role;
  const userDesignationIds = user?.designationId;

  useEffect(() => {
    // Admin never needs a fetch; just reset
    if (userRole === 'admin') {
      setDesignations([]);
      setReady(true);
      return;
    }

    // Only process for employee role with array IDs
    if (userRole !== 'employee') {
      setDesignations([]);
      setReady(true);
      return;
    }

    // Normalise IDs: can be string IDs or objects {_id, id, $oid}
    const normaliseIds = (raw: any): string[] =>
      (Array.isArray(raw) ? raw : raw ? [raw] : [])
        .map((d: any) => {
          if (typeof d === 'string') return d;
          if (d && typeof d === 'object') {
            return d?._id || d?.id || d?.$oid || d?.toString?.() || '';
          }
          return '';
        })
        .filter((id: string) => !!id);

    const tokenIds = normaliseIds(userDesignationIds);
    const userId = user?._id;

    const fetchDesignations = async () => {
      setLoading(true);
      setReady(false);
      try {
        // The token's designationId is a snapshot from login, so a designation
        // assigned or removed since then would be missed. Read the employee's
        // current designations, falling back to the token if that fails.
        const [userRes, res] = await Promise.all([
          userId
            ? axiosInstance.get(`/users/${userId}`).catch(() => null)
            : Promise.resolve(null),
          axiosInstance.get('/designation?limit=all'),
        ]);
        const freshUser = userRes?.data?.data;
        const ids =
          freshUser && 'designationId' in freshUser
            ? normaliseIds(freshUser.designationId)
            : tokenIds;

        const result: any[] = res?.data?.data?.result || res?.data?.data || res?.data || [];
        const allowedIds = new Set(ids);
        const valid = result.filter((d: any) => d && d._id && allowedIds.has(d._id));
        setDesignations(valid);
      } catch {
        setDesignations([]);
      } finally {
        setLoading(false);
        setReady(true);
      }
    };

    fetchDesignations();
  }, [userRole, userDesignationIds, user?._id]);

  /* ---------------------------------------------------------------
     Aggregate permissions with OR logic across fetched designations
     --------------------------------------------------------------- */
  const aggregatedPermissions = useMemo(() => {
    const agg: Record<ModuleKey, DesignationModulePermission> = {
      hr: { enabled: false, items: {} },
      sms: { enabled: false, items: {} },
      accounts: { enabled: false, items: {} },
      accessControl: { enabled: false, items: {} },
      template: { enabled: false, items: {} },
      manager: { enabled: false, items: {} },
    };

    // Admin → full access (all modules / all actions enabled)
    if (user?.role === 'admin') {
      (Object.keys(agg) as ModuleKey[]).forEach((mod) => {
        agg[mod] = { enabled: true, items: {} };
        moduleItemNames[mod]?.forEach((item) => {
          agg[mod]!.items![item] = {
            view: true,
            create: true,
            edit: true,
            delete: true,
          };
        });
      });
      return agg;
    }

    // Non-employee or no fetched designations → everything disabled
    if (user?.role !== 'employee' || designations.length === 0) {
      return agg;
    }

    // Aggregate: any designation that enables a module / grants an action wins
    for (const des of designations) {
      if (!des || !des.permissions) continue;
      const perms = des.permissions;

      (Object.keys(agg) as ModuleKey[]).forEach((mod) => {
        const modPerm = perms[mod] as DesignationModulePermission | undefined;
        if (!modPerm) return;

        // Module-level OR
        if (modPerm.enabled) {
          agg[mod]!.enabled = true;
        }

        // Item-level OR
        const modItems = modPerm.items || {};
        const currentItems = agg[mod]!.items || {};
        const itemList = moduleItemNames[mod] || [];

        for (const itemName of itemList) {
          const itemPerm = modItems[itemName] as
            | DesignationItemPermission
            | undefined;
          if (!itemPerm) continue;

          if (!currentItems[itemName]) {
            currentItems[itemName] = {
              view: false,
              create: false,
              edit: false,
              delete: false,
            };
          }

          const actions: (keyof DesignationItemPermission)[] = [
            'view',
            'create',
            'edit',
            'delete',
          ];
          actions.forEach((action) => {
            if (itemPerm[action] === true) {
              (currentItems[itemName] as any)[action] = true;
            }
          });
        }

        agg[mod]!.items = currentItems;
      });
    }

    return agg;
  }, [user?.role, designations]);

  /* ---------------------------------------------------------------
     Public helper functions
     --------------------------------------------------------------- */

  /** Module enabled? */
  const isModuleEnabled = (mod: ModuleKey): boolean => {
    if (user?.role === 'admin') return true;
    return aggregatedPermissions[mod]?.enabled === true;
  };

  /** Can view this item? (used for nav visibility) */
  const canViewItem = (mod: ModuleKey, item?: string): boolean => {
    if (user?.role === 'admin') return true;
    if (!isModuleEnabled(mod)) return false;
    const targetItem = item || 'dashboard';
    return aggregatedPermissions[mod]?.items?.[targetItem]?.view === true;
  };

  /** Can create? (show Create button) */
  const canCreate = (mod: ModuleKey, item?: string): boolean => {
    if (user?.role === 'admin') return true;
    if (!isModuleEnabled(mod)) return false;
    const targetItem = item || 'dashboard';
    return aggregatedPermissions[mod]?.items?.[targetItem]?.create === true;
  };

  /** Can edit? (show Edit button) */
  const canEdit = (mod: ModuleKey, item?: string): boolean => {
    if (user?.role === 'admin') return true;
    if (!isModuleEnabled(mod)) return false;
    const targetItem = item || 'dashboard';
    return aggregatedPermissions[mod]?.items?.[targetItem]?.edit === true;
  };

  /** Can delete? (show Delete button) */
  const canDelete = (mod: ModuleKey, item?: string): boolean => {
    if (user?.role === 'admin') return true;
    if (!isModuleEnabled(mod)) return false;
    const targetItem = item || 'dashboard';
    return aggregatedPermissions[mod]?.items?.[targetItem]?.delete === true;
  };

  /** Get full permission object for a module/item */
  const getItemPermission = (
    mod: ModuleKey,
    item?: string
  ): DesignationItemPermission => {
    if (user?.role === 'admin') {
      return { view: true, create: true, edit: true, delete: true };
    }
    const targetItem = item || 'dashboard';
    return (
      aggregatedPermissions[mod]?.items?.[targetItem] || {
        view: false,
        create: false,
        edit: false,
        delete: false,
      }
    );
  };

  /** List of enabled module keys for the current employee */
  const getAllowedModules = (): ModuleKey[] => {
    if (user?.role === 'admin') {
      return ['hr', 'sms', 'accounts', 'accessControl', 'template', 'manager'];
    }
    return (Object.keys(aggregatedPermissions) as ModuleKey[]).filter(
      (mod) => aggregatedPermissions[mod]?.enabled
    );
  };

  // URL → (module, item) mapping for fine-grained nav filtering
  const urlModuleItemMapping: Record<string, { module: ModuleKey; item: string }> = {
    '/dashboard/hr': { module: 'hr', item: 'dashboard' },
    '/dashboard/hr/employee': { module: 'hr', item: 'employee' },
    '/dashboard/hr/attendance': { module: 'hr', item: 'attendance' },
    '/dashboard/hr/employee-matrix': { module: 'hr', item: 'employeeMatrix' },
    '/dashboard/hr/expiry/rtw': { module: 'hr', item: 'rightToWork' },
    '/dashboard/hr/expiry/passport': { module: 'hr', item: 'passport' },
    '/dashboard/hr/expiry/visa': { module: 'hr', item: 'visa' },
    '/dashboard/hr/expiry/immigration': { module: 'hr', item: 'immigration' },
    '/dashboard/hr/expiry/appraisal': { module: 'hr', item: 'appraisal' },
    '/dashboard/hr/expiry/dbs': { module: 'hr', item: 'dbs' },
    '/dashboard/hr/expiry/training': { module: 'hr', item: 'training' },
    '/dashboard/hr/expiry/induction': { module: 'hr', item: 'induction' },
    '/dashboard/hr/expiry/disciplinary': { module: 'hr', item: 'disciplinary' },
    '/dashboard/hr/expiry/qa': { module: 'hr', item: 'qualityAssurance' },
    '/dashboard/hr/expiry/spot-check': { module: 'hr', item: 'spotCheck' },
    '/dashboard/hr/expiry/supervision': { module: 'hr', item: 'supervision' },
    '/dashboard/hr/expiry/required-documents': { module: 'hr', item: 'requiredDocuments' },
    '/dashboard/hr/leave-approval': { module: 'hr', item: 'leaveApproval' },
    '/dashboard/hr/jobs': { module: 'hr', item: 'jobs' },
    '/dashboard/hr/job-applicants': { module: 'hr', item: 'jobs' },
    '/dashboard/hr/settings/department': { module: 'hr', item: 'settings' },
    '/dashboard/hr/settings/designation': { module: 'hr', item: 'settings' },
    '/dashboard/hr/settings/schedule-check': { module: 'hr', item: 'settings' },
    '/dashboard/hr/settings/training': { module: 'hr', item: 'settings' },
    '/dashboard/hr/settings/bank-holiday': { module: 'hr', item: 'settings' },
    '/dashboard/hr/settings/manage-holiday': { module: 'hr', item: 'settings' },
    '/dashboard/hr/settings/attendance-account': { module: 'hr', item: 'settings' },
    '/dashboard/sms': { module: 'sms', item: 'dashboard' },
    '/dashboard/sms/campus': { module: 'sms', item: 'campus' },
    '/dashboard/sms/intake': { module: 'sms', item: 'intake' },
    '/dashboard/sms/awarding-body': { module: 'sms', item: 'awardingBody' },
    '/dashboard/sms/course-category': { module: 'sms', item: 'courseCategory' },
    '/dashboard/sms/course': { module: 'sms', item: 'courseManagement' },
    '/dashboard/sms/teachers': { module: 'sms', item: 'teacherCourse' },
    '/dashboard/sms/attendance': { module: 'sms', item: 'studentAttendance' },
    '/dashboard/sms/assignments': { module: 'sms', item: 'assignmentManagement' },
    '/dashboard/sms/student-assignments': { module: 'sms', item: 'studentAssignment' },
    '/dashboard/sms/agent': { module: 'sms', item: 'agent' },
    '/dashboard/sms/student': { module: 'sms', item: 'student' },
    '/dashboard/sms/student-flags': { module: 'sms', item: 'studentFlag' },
    '/dashboard/sms/tickets': { module: 'sms', item: 'supportTicket' },
    '/dashboard/sms/flag-categories': { module: 'sms', item: 'settings' },
    '/dashboard/sms/applicantions': { module: 'sms', item: 'admission' },
    '/dashboard/sms/offer-accepted': { module: 'sms', item: 'admission' },
    '/dashboard/sms/assessments': { module: 'sms', item: 'admission' },
    '/dashboard/sms/assessments/results': { module: 'sms', item: 'admission' },
    '/dashboard/sms/assessments/submitted': { module: 'sms', item: 'admission' },
    '/dashboard/sms/application-status': { module: 'sms', item: 'settings' },
    '/dashboard/sms/flags': { module: 'sms', item: 'settings' },
    '/dashboard/sms/emails': { module: 'sms', item: 'settings' },
    '/dashboard/sms/bank': { module: 'sms', item: 'settings' },
    '/dashboard/accounts': { module: 'accounts', item: 'dashboard' },
    '/dashboard/accounts/remit': { module: 'accounts', item: 'remit' },
    '/dashboard/accounts/student-fee': { module: 'accounts', item: 'studentFee' },
    '/dashboard/accounts/methods': { module: 'accounts', item: 'methods' },
    '/dashboard/employee': { module: 'hr', item: 'employee' },
    '/dashboard/template': { module: 'template', item: 'template' },
    '/dashboard/manager': { module: 'manager', item: 'classAttendance' },
  };

  /**
   * Filter a generic nav-item array based on URL/module/item view access.
   * If user is admin, returns items unchanged.
   * If canViewItem is false for an item/sub-item, it is hidden.
   */
  const filterNavItems = (items: any[]): any[] => {
    if (user?.role === 'admin') return items;

    const filterItem = (item: any): any | null => {
      const url = (item.url || '').toLowerCase();
      const mapping = urlModuleItemMapping[url];

      // Filter sub-items recursively first
      let filteredSubItems: any[] = [];
      if (item.items && Array.isArray(item.items) && item.items.length > 0) {
        filteredSubItems = item.items
          .map((sub: any) => filterItem(sub))
          .filter(Boolean);
      }

      // For parent items with sub-items: keep only if at least one sub-item remains,
      // or if the parent itself has a direct view permission and we want to keep it.
      // Here we hide the parent when no sub-items are visible.
      if (item.items && item.items.length > 0) {
        if (filteredSubItems.length === 0) return null;
        return { ...item, items: filteredSubItems };
      }

      // Leaf item
      if (mapping) {
        return canViewItem(mapping.module, mapping.item) ? item : null;
      }

      // Fallback for leaf items without mapping: check module enabled by URL pattern
      const moduleMatch = url.match(/\/dashboard\/(hr|sms|accounts|employee)/);
      if (moduleMatch) {
        const modKey = moduleMatch[1] === 'hr' || moduleMatch[1] === 'employee' ? 'hr' as ModuleKey :
                        moduleMatch[1] === 'sms' ? 'sms' as ModuleKey :
                        moduleMatch[1] === 'accounts' ? 'accounts' as ModuleKey : null;
        if (modKey && !isModuleEnabled(modKey)) return null;
      }

      return item;
    };

    return items.map((item: any) => filterItem(item)).filter(Boolean);
  };

  return {
    user,
    loading,
    ready,
    designations,
    aggregatedPermissions,
    isModuleEnabled,
    canViewItem,
    canCreate,
    canEdit,
    canDelete,
    getItemPermission,
    getAllowedModules,
    filterNavItems,
  };
};
