export type MarketplaceIntent = {
  bookingSitterId?: string;
  bookingServiceId?: string;
  inquiryBusinessId?: string;
};

const listingId = /^(sitter|business)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validMarketplaceIntent(params: MarketplaceIntent): MarketplaceIntent {
  if (params.bookingSitterId && params.bookingSitterId.startsWith("sitter-") && listingId.test(params.bookingSitterId))
    return { bookingSitterId: params.bookingSitterId,
      ...(params.bookingServiceId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.bookingServiceId)
        ? { bookingServiceId: params.bookingServiceId } : {}) };
  if (params.inquiryBusinessId && params.inquiryBusinessId.startsWith("business-") && listingId.test(params.inquiryBusinessId))
    return { inquiryBusinessId: params.inquiryBusinessId };
  return {};
}

export function hasMarketplaceIntent(intent: MarketplaceIntent) {
  return Boolean(intent.bookingSitterId || intent.inquiryBusinessId);
}

export function marketplaceDestination(intent: MarketplaceIntent) {
  if (intent.bookingSitterId)
    return { pathname: "/bookings/new/[id]" as const,
      params: { id: intent.bookingSitterId, ...(intent.bookingServiceId ? { serviceId: intent.bookingServiceId } : {}) } };
  if (intent.inquiryBusinessId)
    return { pathname: "/stores/[id]/inquire" as const, params: { id: intent.inquiryBusinessId } };
  return "/home" as const;
}
