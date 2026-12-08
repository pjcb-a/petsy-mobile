export function shouldFetchOwnAvailability(
  role: string | null,
  providerOperational: boolean,
  providerClassification: string | null,
) {
  return role === "sitter" && providerOperational && providerClassification !== "organization";
}
