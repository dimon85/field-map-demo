import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "./page";

describe("Home", () => {
  it("renders the page heading", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { name: "Field map" })).toBeInTheDocument();
  });

  it("shows a map skeleton while the map code loads", () => {
    render(<Home />);
    expect(screen.getByRole("status", { name: "Loading map" })).toBeInTheDocument();
  });
});
