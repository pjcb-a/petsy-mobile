import type { Sitter } from "./model";

export const petNannyProviderId = process.env.EXPO_PUBLIC_PET_NANNY_PROVIDER_ID?.trim();

export function petNannyLogoFallback(sitter: Sitter): number | undefined {
  return petNannyProviderId && sitter.id === petNannyProviderId && sitter.providerClassification === "organization"
    ? require("../../../assets/branding/PetNanny_Logo.jpg") : undefined;
}
