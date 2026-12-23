import axios from "axios";
import type { WorkspaceApp } from 'src/features/launcher/appNavigation';

export const api = axios.create({
  baseURL: "http://172.16.0.120:3000/api/v1",
});


export const fetchApps = async (): Promise<WorkspaceApp[]> => {
  const response = await api.get("/apps");
  return (response.data.data ?? []).map((app: WorkspaceApp) => ({
    ...app,
    modules: app.modules.map((module) => ({
      ...module,
      pages: module.pages.filter((page) => page.url !== '/subscription-management'),
    })),
  }));
};



