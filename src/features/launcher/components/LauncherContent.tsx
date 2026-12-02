import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import LauncherAppItem from './LauncherAppItem';
import employeesIcon from '../../../assets/images/logos/employees.png';
import CRMIcon from '../../../assets/images/logos/CRM.png';
import administrationIcon from '../../../assets/images/logos/administrator.png'
import salesIcon from '../../../assets/images/logos/sales.png';
import { useTranslation } from "react-i18next";
import { useNavigate } from 'react-router-dom';
import { fetchApps } from 'src/shared/api/axios';
import { useAuth } from 'src/features/auth/hooks/useAuth';
import type { WorkspaceApp } from '../appNavigation';
import { withAppContext } from '../appNavigation';

const appIcons: Record<string, string> = {
  administration: administrationIcon,
  crm: CRMIcon,
  sales: salesIcon,
  employees: employeesIcon,
};


function LauncherContent() {
  const { i18n } = useTranslation();
  const nav = useNavigate();
  const { hasPermission } = useAuth();
  const appsQuery = useQuery({ queryKey: ['workspace-apps'], queryFn: fetchApps });
  const apps = useMemo(() => {
    const availableApps = (appsQuery.data ?? []).map((app) => ({
          ...app,
          modules: app.modules.map((module) => ({
            ...module,
            pages: module.pages.filter((page) => hasPermission(page.url, 'READ')),
          })),
        }));

    return availableApps.filter((app) =>
      app.modules.some((module) => module.pages.length > 0),
    );
  }, [appsQuery.data, hasPermission]);

  const launchApp = (app: WorkspaceApp) => {
    nav(withAppContext('/announcements', app.id));
  };

  return (
    <div className="launcher-content-outer-container">
        <div className="launcher-content-inner-container">
            {apps.map((app, index) => (
              <LauncherAppItem
                key={app.id}
                name={i18n.language === 'ar' ? app.name_ar : app.name_en}
                icon={appIcons[app.code.toLowerCase()] ?? appIcons[index % Object.keys(appIcons).length]}
                iconClass={`icon${(index % 5) + 1}`}
                onClick={() => launchApp(app)}
              />
            ))}
        </div>
    </div>
  )
}

export default LauncherContent
