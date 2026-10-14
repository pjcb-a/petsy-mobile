import AsyncStorage from "@react-native-async-storage/async-storage";
import type { PropsWithChildren } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  demoBusinessReviews,
  mergeDemoBusinessReviews,
} from "@/features/demo/demoBusinessReviews";
import { DEMO_MODE } from "@/features/demo/demoMode";
import { persistUserChange } from "@/features/demo/userChanges";
import {
  hasCompleteOwnerProfile,
  useProfiles,
} from "@/features/profiles/ProfileStore";
import { isValidEmail } from "@/features/profiles/email";
import { useRole } from "@/features/roles/RoleStore";

import { businessReviewRestriction } from "./reviewEligibility";
import { useBusinesses } from "./useBusinesses";

export const BUSINESS_REVIEWS_STORAGE_KEY = "@petsy/business-reviews/v1";
const STORAGE_KEY = BUSINESS_REVIEWS_STORAGE_KEY;
const demoReviews = DEMO_MODE ? demoBusinessReviews() : [];
const demoReviewIds = new Set(demoReviews.map((review) => review.id));

export type BusinessReview = {
  id: string;
  businessId: string;
  reviewerAccountId: string;
  reviewerName: string;
  reviewerEmail: string;
  score: number;
  comment: string;
  createdAt: string;
};

type BusinessReviewsValue = {
  reviews: BusinessReview[];
  isReady: boolean;
  error: string | null;
  submitReview: (
    businessId: string,
    score: number,
    comment: string,
  ) => Promise<void>;
  retryLoad: () => Promise<boolean>;
};

const BusinessReviewsContext = createContext<BusinessReviewsValue | null>(null);

function isReview(value: unknown): value is BusinessReview {
  if (!value || typeof value !== "object") return false;
  const review = value as Record<string, unknown>;
  return (
    typeof review.id === "string" &&
    !!review.id &&
    typeof review.businessId === "string" &&
    !!review.businessId &&
    typeof review.reviewerAccountId === "string" &&
    !!review.reviewerAccountId &&
    typeof review.reviewerName === "string" &&
    !!review.reviewerName &&
    typeof review.reviewerEmail === "string" &&
    isValidEmail(review.reviewerEmail) &&
    Number.isInteger(review.score) &&
    Number(review.score) >= 1 &&
    Number(review.score) <= 5 &&
    typeof review.comment === "string" &&
    review.comment.trim().length > 0 &&
    review.comment.length <= 500 &&
    typeof review.createdAt === "string" &&
    !Number.isNaN(Date.parse(review.createdAt))
  );
}

function parseReviews(raw: string | null): BusinessReview[] {
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isReview))
    throw new Error("Invalid saved reviews");
  const pairs = new Set<string>();
  for (const review of parsed as BusinessReview[]) {
    const pair = `${review.businessId}\u0000${review.reviewerAccountId}`;
    if (pairs.has(pair)) throw new Error("Duplicate saved review");
    pairs.add(pair);
  }
  return parsed;
}

export function BusinessReviewsProvider({ children }: PropsWithChildren) {
  const { role, accountId } = useRole();
  const { owner } = useProfiles();
  const businesses = useBusinesses();
  const [reviews, setReviews] = useState<BusinessReview[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reviewsRef = useRef<BusinessReview[]>([]);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const lastReviewsJsonRef = useRef<string | null>(null);
  const readyRef = useRef(false);

  const retryLoad = useCallback(async () => {
    if (!readyRef.current) setIsReady(false);
    setError(null);
    try {
      await queueRef.current;
      const saved = parseReviews(await AsyncStorage.getItem(STORAGE_KEY));
      const loaded = mergeDemoBusinessReviews(saved, demoReviews);
      const serialized = JSON.stringify(loaded);
      if (serialized !== lastReviewsJsonRef.current) {
        reviewsRef.current = loaded;
        lastReviewsJsonRef.current = serialized;
        setReviews(loaded);
      }
      readyRef.current = true;
      setIsReady(true);
      return true;
    } catch {
      setError("Business reviews could not be loaded. Please try again.");
      return false;
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void retryLoad();
    }, 0);
    return () => clearTimeout(timer);
  }, [retryLoad]);

  const submitReview = useCallback(
    (businessId: string, score: number, comment: string) => {
      if (!isReady)
        return Promise.reject(new Error("Reviews are still loading."));
      const operation = queueRef.current.then(async () => {
        const business = businesses.find((item) => item.id === businessId);
        if (
          role !== "owner" ||
          !accountId ||
          !hasCompleteOwnerProfile(owner) ||
          !isValidEmail(owner?.email ?? "")
        )
          throw new Error(
            "Complete your pet owner profile and email before reviewing.",
          );
        if (!business) throw new Error("Business unavailable.");
        const restriction = businessReviewRestriction(
          business,
          accountId,
          reviewsRef.current,
        );
        if (restriction === "own-business")
          throw new Error("You cannot review your own business.");
        if (restriction === "already-reviewed")
          throw new Error("You already reviewed this business.");
        if (
          !Number.isInteger(score) ||
          score < 1 ||
          score > 5 ||
          !comment.trim() ||
          comment.trim().length > 500
        )
          throw new Error(
            "Choose 1–5 stars and write a review of up to 500 characters.",
          );
        const review: BusinessReview = {
          id: `review-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
          businessId,
          reviewerAccountId: accountId,
          reviewerName: owner!.name.trim(),
          reviewerEmail: owner!.email.trim().toLowerCase(),
          score,
          comment: comment.trim(),
          createdAt: new Date().toISOString(),
        };
        const next = [review, ...reviewsRef.current];
        await persistUserChange(
          [
            [
              STORAGE_KEY,
              JSON.stringify(
                next.filter((item) => !demoReviewIds.has(item.id)),
              ),
            ],
          ],
          accountId,
        );
        lastReviewsJsonRef.current = JSON.stringify(next);
        reviewsRef.current = next;
        setReviews(next);
      });
      queueRef.current = operation.then(
        () => undefined,
        () => undefined,
      );
      return operation;
    },
    [isReady, businesses, role, accountId, owner],
  );

  const value = useMemo(
    () => ({ reviews, isReady, error, submitReview, retryLoad }),
    [reviews, isReady, error, submitReview, retryLoad],
  );
  return (
    <BusinessReviewsContext.Provider value={value}>
      {children}
    </BusinessReviewsContext.Provider>
  );
}

export function useBusinessReviews() {
  const value = useContext(BusinessReviewsContext);
  if (!value)
    throw new Error(
      "useBusinessReviews must be used inside BusinessReviewsProvider.",
    );
  return value;
}
