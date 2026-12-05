import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

describe("App", () => {
    it("renders the app title", () => {
        // Example test - replace with actual app component
        render(<h1>Hello, FinTrack!</h1>);
        expect(screen.getByRole("heading")).toHaveTextContent("Hello, FinTrack!");
    });
});