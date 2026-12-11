// jsdom has no layout engine. Supply the browser interfaces used by Taiga UI;
// actual layout, dropdown positioning and keyboard focus are checked in the browser.
if (!window.matchMedia) {
  window.matchMedia = (query) =>
    Object.assign(new EventTarget(), {
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    }) as MediaQueryList;
}
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}
