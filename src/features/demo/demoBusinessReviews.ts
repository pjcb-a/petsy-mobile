import type { BusinessReview } from "@/features/businesses/BusinessReviewsStore";

import { demoTimestamp } from "./demoDates";
import { demoReviewers } from "./demoReviewers";

const reviewSpecs = [
  {
    businessId: "seed-paw-and-whisker",
    scores: [5, 4, 5],
    comments: [
      "Our dog came home clean and relaxed.",
      "The grooming team listened to our coat-care notes.",
      "A gentle nail trim and a clear pickup update.",
    ],
  },
  {
    businessId: "seed-happy-tails",
    scores: [5, 5, 4],
    comments: [
      "The puppy class gave us useful routines to practice at home.",
      "Patient trainers and a welcoming small group.",
      "Clear advice on everyday manners.",
    ],
  },
  {
    businessId: "seed-bicol-pet-supply",
    scores: [4, 5, 5],
    comments: [
      "Good selection of food and walking basics.",
      "Staff helped us find a suitable harness size.",
      "Easy stop for our regular pet supplies.",
    ],
  },
  {
    businessId: "seed-riverside-vet",
    scores: [5, 4, 5],
    comments: [
      "The consultation was calm and easy to follow.",
      "Helpful guidance for our pet's routine care.",
      "They explained the next steps clearly.",
    ],
  },
  {
    businessId: "seed-mabolo-daycare",
    scores: [5, 5, 4],
    comments: [
      "Our dog settled in well during daycare.",
      "We appreciated the play and rest updates.",
      "The pickup process was organized.",
    ],
  },
  {
    businessId: "seed-pili-pet-haven",
    scores: [4, 5, 4],
    comments: [
      "A comfortable short stay for our pet.",
      "The team followed our feeding instructions.",
      "Bathing was convenient during the stay.",
    ],
  },
  {
    businessId: "seed-second-chance-pets",
    scores: [5, 5, 4],
    comments: [
      "Thoughtful advice before bringing a new pet home.",
      "They answered our adoption questions patiently.",
      "Helpful care guidance for first-time owners.",
    ],
  },
] as const;

// Casa Exotics intentionally has no reviews to demonstrate the existing empty state.
export function demoBusinessReviews(): BusinessReview[] {
  return reviewSpecs.flatMap((spec, businessIndex) =>
    spec.scores.map((score, reviewIndex) => {
      const reviewer =
        demoReviewers[(businessIndex * 2 + reviewIndex) % demoReviewers.length];
      return {
        id: `demo-business-review-${spec.businessId}-${reviewer.id}`,
        businessId: spec.businessId,
        reviewerAccountId: reviewer.id,
        reviewerName: reviewer.name,
        reviewerEmail: reviewer.email,
        score,
        comment: spec.comments[reviewIndex],
        createdAt: demoTimestamp(-4 - businessIndex * 2 - reviewIndex * 3),
      };
    }),
  );
}

export function mergeDemoBusinessReviews(
  saved: BusinessReview[],
  fixtures: BusinessReview[],
): BusinessReview[] {
  const savedIds = new Set(saved.map((review) => review.id));
  const savedPairs = new Set(
    saved.map(
      (review) => `${review.businessId}\u0000${review.reviewerAccountId}`,
    ),
  );
  return [
    ...saved,
    ...fixtures.filter(
      (review) =>
        !savedIds.has(review.id) &&
        !savedPairs.has(
          `${review.businessId}\u0000${review.reviewerAccountId}`,
        ),
    ),
  ];
}
