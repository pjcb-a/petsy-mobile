import type { BusinessReview } from "./BusinessReviewsStore";

export function businessRatingSummary(reviews: BusinessReview[], businessId: string) {
  const scores = reviews.filter((review) => review.businessId === businessId).map((review) => review.score);
  if (scores.length === 0) return null;
  return { average: scores.reduce((sum, score) => sum + score, 0) / scores.length, count: scores.length };
}
