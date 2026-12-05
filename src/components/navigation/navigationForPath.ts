import { isPublicNavigationPath, navigationConfig, type NavigationMode, type TabName } from "./navigationConfig";

// undefined hides the bar; null leaves it visible with no selected tab.
export function navigationForPath(pathname: string, mode: NavigationMode): TabName | null | undefined {
  const config = navigationConfig[mode];
  if (!isPublicNavigationPath(pathname) && !config.workspacePaths.some((path) => path === pathname)) return undefined;
  return config.items.find((item) => item.matches(pathname))?.id ?? null;
}
