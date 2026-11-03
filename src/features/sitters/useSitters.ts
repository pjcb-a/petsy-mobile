import { useSitterDirectory } from "./SitterDirectoryStore";
import type { Sitter } from "./model";

export function useSitters(): Sitter[] {
  return useSitterDirectory().sitters;
}

export function sitterLocation(sitter: Sitter): string {
  return [sitter.area, sitter.city].filter(Boolean).join(", ");
}
