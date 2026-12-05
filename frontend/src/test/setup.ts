import "@testing-library/jest-dom";

// Mock browser APIs
global.resizeTo = (width: number, height: number) => {
    Object.defineProperty(window, "innerWidth", { value: width });
    Object.defineProperty(window, "innerHeight", { value: height });
    window.dispatchEvent(new Event("resize"));
};