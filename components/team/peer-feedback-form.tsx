"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Star } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/input";
import { submitPeerFeedback } from "@/app/(app)/team/actions";
import { feedbackSchema, firstIssue } from "@/server/validators";
import { FEEDBACK_DIMENSIONS, FEEDBACK_DIMENSION_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { FeedbackDimension } from "@/types";

/**
 * Peer feedback form (client). Submits via the submitPeerFeedback server
 * action, which enforces the feedback.create permission, self-rating and
 * one-rating-per-dimension rules server-side.
 *
 * Peer feedback is transparent by design: the author's name is shown next to
 * the rating on the member page.
 */

/** 1-5 star display, optionally interactive (form) or read-only (lists). */
export function StarRating({
  value,
  onChange,
  className,
}: {
  value: number;
  onChange?: (value: number) => void;
  className?: string;
}) {
  const [hover, setHover] = useState(0);
  const shown = hover > 0 ? hover : value;

  if (!onChange) {
    return (
      <span
        className={cn("inline-flex items-center gap-0.5", className)}
        role="img"
        aria-label={`Rated ${value} of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cn(
              "h-3.5 w-3.5",
              value >= i ? "fill-amber-400 text-amber-400" : "text-slate-300"
            )}
          />
        ))}
      </span>
    );
  }

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      role="radiogroup"
      aria-label="Rating (1 to 5 stars)"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} ${i === 1 ? "star" : "stars"}`}
          onClick={() => onChange(i)}
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover(0)}
          className="rounded p-0.5 transition-colors hover:bg-warning-container"
        >
          <Star
            className={cn(
              "h-5 w-5",
              shown >= i ? "fill-amber-400 text-amber-400" : "text-slate-300"
            )}
          />
        </button>
      ))}
    </span>
  );
}

export function PeerFeedbackForm({
  toUserId,
  toUserName,
  taskId,
}: {
  toUserId: string;
  toUserName: string;
  /** Optional task context; when omitted the rating is general feedback (one per dimension per pair). */
  taskId?: string;
}) {
  const router = useRouter();
  const [dimension, setDimension] = useState<FeedbackDimension>("QUALITY");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (rating < 1) {
      toast.error("Select a rating from 1 to 5 stars");
      return;
    }
    const check = feedbackSchema.safeParse({
      toUserId,
      taskId: taskId ?? "",
      dimension,
      rating,
      comment,
    });
    if (!check.success) {
      toast.error(firstIssue(check.error));
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPeerFeedback({
        toUserId,
        taskId: taskId && taskId.length > 0 ? taskId : undefined,
        dimension,
        rating,
        comment,
      });
      if (res.ok) {
        toast.success(`Feedback submitted for ${toUserName}`);
        setRating(0);
        setComment("");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title={`Rate ${toUserName}`}
        subtitle="Your name is shown alongside the feedback — peer feedback is transparent."
      />
      <CardBody>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field label="Dimension" htmlFor="feedback-dimension">
            <Select
              id="feedback-dimension"
              value={dimension}
              onChange={(e) => setDimension(e.target.value as FeedbackDimension)}
            >
              {FEEDBACK_DIMENSIONS.map((d) => (
                <option key={d} value={d}>
                  {FEEDBACK_DIMENSION_LABEL[d]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Rating" hint="1 = needs improvement, 5 = exceptional">
            <div className="flex h-9.5 items-center">
              <StarRating value={rating} onChange={setRating} />
            </div>
          </Field>

          <Field label="Comment (optional)" htmlFor="feedback-comment">
            <Textarea
              id="feedback-comment"
              value={comment}
              maxLength={1000}
              placeholder="Something specific and constructive — what went well, what could improve."
              onChange={(e) => setComment(e.target.value)}
            />
          </Field>

          <div className="flex items-center justify-end gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Submitting…" : "Submit feedback"}
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
