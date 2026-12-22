"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { demoTestimonials } from "../data/testimonials";
import { TestimonialCard } from "./testimonial-card";

/**
 * Accessible single-slide testimonial carousel with explicit controls and
 * dot navigation. Content is clearly labelled sample data.
 */
export function TestimonialSlider() {
  const [activeIndex, setActiveIndex] = useState(0);
  const total = demoTestimonials.length;

  if (total === 0) {
    return null;
  }

  const active = demoTestimonials[activeIndex] ?? demoTestimonials[0];

  const goTo = (index: number) => {
    setActiveIndex(((index % total) + total) % total);
  };

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label="Sample patient testimonials"
      className="mt-10"
    >
      <div aria-live="polite" aria-atomic="true" className="mx-auto max-w-2xl">
        <p className="sr-only">
          Slide {activeIndex + 1} of {total}
        </p>
        {active ? <TestimonialCard testimonial={active} /> : null}
      </div>

      <div className="mt-5 flex items-center justify-center gap-4">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Previous testimonial"
          onClick={() => goTo(activeIndex - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>

        <div className="flex items-center gap-2">
          {demoTestimonials.map((testimonial, index) => (
            <button
              key={testimonial.id}
              type="button"
              aria-label={`Show testimonial ${index + 1}`}
              aria-current={index === activeIndex ? "true" : undefined}
              onClick={() => goTo(index)}
              className={cn(
                "size-2.5 rounded-full transition-colors focus-visible:ring-4 focus-visible:ring-emerald-500/25 focus-visible:outline-none",
                index === activeIndex
                  ? "bg-emerald-600"
                  : "bg-slate-300 hover:bg-emerald-300",
              )}
            />
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Next testimonial"
          onClick={() => goTo(activeIndex + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
