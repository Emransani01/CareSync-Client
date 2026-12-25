import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AsyncSection } from "@/components/shared/async-section";
import { CardGridSkeleton } from "@/components/shared/loading-skeletons";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/features/dashboard/components/confirm-button";
import { DashboardPagination } from "@/features/dashboard/components/dashboard-pagination";

describe("Button loading state", () => {
  it("disables the button, marks it busy, and hides the spinner from assistive tech", () => {
    const { rerender } = render(<Button loading>Saving…</Button>);

    const button = screen.getByRole("button", { name: "Saving…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    const spinner = button.querySelector('[data-slot="button-spinner"]');
    expect(spinner).not.toBeNull();
    expect(spinner).toHaveAttribute("aria-hidden", "true");

    rerender(<Button>Saving…</Button>);
    expect(button).toBeEnabled();
    expect(button).not.toHaveAttribute("aria-busy");
    expect(button.querySelector('[data-slot="button-spinner"]')).toBeNull();
  });

  it("does not fire click handlers while loading", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Pay now
      </Button>,
    );

    await user.click(screen.getByRole("button", { name: "Pay now" }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("AsyncSection", () => {
  it("renders a single accessible label when a skeleton is supplied", () => {
    render(
      <AsyncSection
        status="loading"
        loadingLabel="Loading doctors…"
        skeleton={<CardGridSkeleton label="Loading doctors…" count={2} />}
      >
        <p>Loaded content</p>
      </AsyncSection>,
    );

    expect(screen.getAllByText("Loading doctors…")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Loaded content")).not.toBeInTheDocument();
    const skeletons = document.querySelectorAll('[data-slot="skeleton"]');
    expect(skeletons.length).toBeGreaterThan(0);
    skeletons.forEach((skeleton) =>
      expect(skeleton).toHaveAttribute("aria-hidden", "true"),
    );
  });

  it("renders an accessible spinner without a skeleton", () => {
    render(
      <AsyncSection status="loading" loadingLabel="Loading appointments…">
        <p>Loaded content</p>
      </AsyncSection>,
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading appointments…");
    expect(status).toHaveAttribute("aria-busy", "true");
  });

  it("keeps stale content visible and announces an inline refresh", () => {
    render(
      <AsyncSection
        status="loading"
        isRefreshing
        refreshingLabel="Updating results…"
        loadingLabel="Loading results…"
      >
        <p>Stale result row</p>
      </AsyncSection>,
    );

    expect(screen.getByText("Stale result row")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Updating results…");
    expect(screen.queryByText("Loading results…")).not.toBeInTheDocument();
  });

  it("renders a retryable error state", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <AsyncSection
        status="error"
        error={new Error("Synthetic outage")}
        errorTitle="Could not load records"
        onRetry={onRetry}
      >
        <p>Loaded content</p>
      </AsyncSection>,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Could not load records");
    expect(alert).toHaveTextContent("Synthetic outage");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders an empty state with an optional next-step action", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    render(
      <AsyncSection
        status="success"
        isEmpty
        emptyTitle="No specialists found"
        emptyDescription="Try widening your filters."
        emptyAction={
          <Button onClick={onReset} variant="outline">
            Reset filters
          </Button>
        }
      >
        <p>Loaded content</p>
      </AsyncSection>,
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("No specialists found");
    expect(status).toHaveTextContent("Try widening your filters.");
    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("renders children once data is available", () => {
    render(
      <AsyncSection status="success">
        <p>Loaded content</p>
      </AsyncSection>,
    );

    expect(screen.getByText("Loaded content")).toBeInTheDocument();
  });
});

describe("DashboardPagination", () => {
  it("renders nothing when there is only one page", () => {
    const { container } = render(
      <DashboardPagination
        page={1}
        totalPages={1}
        hasNextPage={false}
        hasPreviousPage={false}
        onChange={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("keeps controls visible but disabled and announces loading", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DashboardPagination
        page={2}
        totalPages={4}
        totalItems={40}
        hasNextPage
        hasPreviousPage
        onChange={onChange}
        loading
        loadingLabel="Loading page…"
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Results pages" });
    expect(nav).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Page 2 of 4 · 40 total")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading page…");

    const previous = screen.getByRole("button", { name: "Previous" });
    const next = screen.getByRole("button", { name: "Next" });
    expect(previous).toBeDisabled();
    expect(next).toBeDisabled();
    await user.click(next);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("navigates to adjacent pages when enabled", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DashboardPagination
        page={2}
        totalPages={4}
        hasNextPage
        hasPreviousPage
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(onChange).toHaveBeenNthCalledWith(1, 3);
    expect(onChange).toHaveBeenNthCalledWith(2, 1);
  });
});

describe("ConfirmButton", () => {
  it("requires inline confirmation before calling onConfirm", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmButton
        label="Deactivate"
        confirmLabel="Deactivate department"
        description="The department will be hidden."
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Deactivate" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(
      screen.getByRole("group", { name: "Deactivate confirmation" }),
    ).toHaveTextContent("The department will be hidden.");

    await user.click(
      screen.getByRole("button", { name: "Deactivate department" }),
    );
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("disables confirm and cancel while the parent request is pending", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const { rerender } = render(
      <ConfirmButton label="Deactivate" onConfirm={onConfirm} />,
    );

    await user.click(screen.getByRole("button", { name: "Deactivate" }));
    rerender(
      <ConfirmButton label="Deactivate" loading onConfirm={onConfirm} />,
    );

    const confirm = screen.getByRole("button", { name: "Confirm" });
    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute("aria-busy", "true");
    expect(cancel).toBeDisabled();
    await user.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("shows the label button disabled when opened while loading", () => {
    render(<ConfirmButton label="Deactivate" loading onConfirm={vi.fn()} />);

    const button = screen.getByRole("button", { name: "Deactivate" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
