import type { BusinessReview } from "./BusinessReviewsStore";
import type { BusinessProfile } from "./model";

export function businessReviewRestriction(
  business: Pick<BusinessProfile, "id" | "ownerAccountId">,
  accountId: string | null,
  reviews: Pick<BusinessReview, "businessId" | "reviewerAccountId">[],
): "own-business" | "already-reviewed" | null {
  if (!accountId) return null;
  if (business.ownerAccountId === accountId) return "own-business";
  if (reviews.some((review) => review.businessId === business.id && review.reviewerAccountId === accountId)) return "already-reviewed";
  return null;
}
