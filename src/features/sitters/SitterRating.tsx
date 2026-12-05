import {
  RatingBadge,
  ratingBadgeLabel,
  type RatingSummary,
} from "@/components/ui/RatingBadge";

type Props = {
  rating: RatingSummary;
  isReady: boolean;
  error: string | null;
  centered?: boolean;
  subject?: string;
};

export function sitterRatingLabel(props: Props): string {
  return ratingBadgeLabel({ ...props, subject: props.subject ?? "Sitter reliability" });
}

export function SitterRating(props: Props) {
  return <RatingBadge {...props} subject={props.subject ?? "Sitter reliability"} />;
}
