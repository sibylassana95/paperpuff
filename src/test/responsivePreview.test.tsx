import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CvPreviewStage } from "../features/cv/CvPreviewStage";

class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  private callback: ResizeObserverCallback;
  targets: Element[] = [];

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    MockResizeObserver.instances.push(this);
  }

  observe(target: Element) {
    this.targets.push(target);
  }

  unobserve(target: Element) {
    this.targets = this.targets.filter((el) => el !== target);
  }

  disconnect() {
    this.targets = [];
  }

  trigger() {
    this.callback([], this as unknown as ResizeObserver);
  }
}

describe("CvPreviewStage responsive auto-fit scaling", () => {
  const originalResizeObserver = globalThis.ResizeObserver;

  afterEach(() => {
    MockResizeObserver.instances = [];
    globalThis.ResizeObserver = originalResizeObserver;
    vi.restoreAllMocks();
  });

  it("auto-scales the CV sheet to fit narrow containers without horizontal overflow", () => {
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

    const { container } = render(
      <CvPreviewStage pageSize="a4" zoom="fit">
        <div className="cv-paper-sheet">Preview Content</div>
      </CvPreviewStage>
    );

    const canvas = container.querySelector(".preview-canvas") as HTMLDivElement;
    const scaler = container.querySelector(".cv-preview-scaler") as HTMLDivElement;
    const sizer = screen.getByTestId("cv-preview-sizer");

    // Simulate a narrow 440px preview canvas (20px left + 20px right padding -> 398px inner width)
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      paddingLeft: "20px",
      paddingRight: "20px",
    } as CSSStyleDeclaration);
    Object.defineProperty(canvas, "clientWidth", { configurable: true, value: 440 });
    Object.defineProperty(scaler, "offsetWidth", { configurable: true, value: 794 });
    Object.defineProperty(scaler, "offsetHeight", { configurable: true, value: 1123 });

    act(() => {
      for (const observer of MockResizeObserver.instances) {
        observer.trigger();
      }
    });

    const scale = Number(sizer.getAttribute("data-scale"));
    expect(scale).toBeGreaterThan(0.45);
    expect(scale).toBeLessThanOrEqual(0.502);
    expect(parseInt(sizer.style.width, 10)).toBeLessThanOrEqual(398);
    expect(parseInt(sizer.style.height, 10)).toBe(Math.ceil(1123 * scale));
  });

  it("caps fit scale at 1.0 on wide monitors and honors explicit manual zoom levels", () => {
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

    const { container, rerender } = render(
      <CvPreviewStage pageSize="letter" zoom="fit">
        <div className="cv-paper-sheet page-letter">Preview Content</div>
      </CvPreviewStage>
    );

    const canvas = container.querySelector(".preview-canvas") as HTMLDivElement;
    const scaler = container.querySelector(".cv-preview-scaler") as HTMLDivElement;
    const sizer = screen.getByTestId("cv-preview-sizer");

    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      paddingLeft: "20px",
      paddingRight: "20px",
    } as CSSStyleDeclaration);
    Object.defineProperty(canvas, "clientWidth", { configurable: true, value: 1100 });
    Object.defineProperty(scaler, "offsetWidth", { configurable: true, value: 816 });
    Object.defineProperty(scaler, "offsetHeight", { configurable: true, value: 1056 });

    act(() => {
      for (const observer of MockResizeObserver.instances) {
        observer.trigger();
      }
    });

    // Wide viewport should cap at 1.0 rather than upscaling the paper
    expect(Number(sizer.getAttribute("data-scale"))).toBe(1);
    expect(parseInt(sizer.style.width, 10)).toBe(816);

    // Explicit manual zoom overrides auto-fit
    rerender(
      <CvPreviewStage pageSize="letter" zoom="0.6">
        <div className="cv-paper-sheet page-letter">Preview Content</div>
      </CvPreviewStage>
    );
    expect(Number(sizer.getAttribute("data-scale"))).toBe(0.6);
    expect(parseInt(sizer.style.width, 10)).toBe(Math.floor(816 * 0.6));
  });
});
