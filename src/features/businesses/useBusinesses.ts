import { useBusinessDirectory } from "./BusinessDirectoryStore";

export function useBusinesses() {
  return useBusinessDirectory().businesses;
}
