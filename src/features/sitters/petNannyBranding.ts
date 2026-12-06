import type { Sitter } from "./model";

export const petNannyProviderId = process.env.EXPO_PUBLIC_PET_NANNY_PROVIDER_ID?.trim();
export const petNannyLinks = {
  facebookUrl: "https://www.facebook.com/profile.php?id=61591940078723",
  websiteUrl: "https://petnannybicol.vercel.app/",
};

export function validPublicUrl(value: string | undefined): string | undefined {
  try { return value && new URL(value).protocol === "https:" ? value : undefined; }
  catch { return undefined; }
}

export function providerExternalLinks(sitter: Sitter) {
  const partner = petNannyProviderId && sitter.id === petNannyProviderId && sitter.providerClassification === "organization";
  return {
    facebookUrl: validPublicUrl(sitter.facebookUrl) ?? (partner ? petNannyLinks.facebookUrl : undefined),
    websiteUrl: validPublicUrl(sitter.websiteUrl) ?? (partner ? petNannyLinks.websiteUrl : undefined),
  };
}

export function petNannyLogoFallback(sitter: Sitter): number | undefined {
  return petNannyProviderId && sitter.id === petNannyProviderId && sitter.providerClassification === "organization"
    ? require("../../../assets/branding/PetNanny_Logo.jpg") : undefined;
}
