import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CalendarIcon, ListFilterIcon } from "lucide-react";
import { useState } from "react";

import { focusPageSearchBox } from "@/commands/page-search";
import { mount } from "../../../tests/mount";
import { settle } from "../../../tests/react";
import { setWidth } from "../../../tests/viewport";
import { HeaderButton, HeaderSearch } from "./header-controls";
import { ViewHeader } from "./view-header";

/** A header with a search field, which keeps its words, a Filter button and a window menu's trigger. */
function Header({ words = "" }: { words?: string }) {
  const [value, setValue] = useState(words);
  return (
    <>
      <ViewHeader
        end={
          <>
            <HeaderSearch
              label="Search agents"
              onChange={setValue}
              placeholder="Search"
              value={value}
            />
            <HeaderButton icon={ListFilterIcon} label="Filter" />
            <HeaderButton icon={CalendarIcon} label="Window: 4 weeks" short="4 weeks" />
          </>
        }
        title="Agents"
      />
      <button type="button">Elsewhere</button>
      <output>{value}</output>
    </>
  );
}

const header = () => screen.getByRole("banner");
const glyph = () => screen.getByRole("button", { name: "Search agents" });
const field = () =>
  screen.queryByRole("searchbox", { name: "Search agents" }) as HTMLInputElement | null;

/** The text a sighted reader sees in `element`: none of a screen reader's own words. */
function seen(element: Element): string {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let text = "";
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node.parentElement?.closest(".sr-only") == null) text += node.textContent;
  }
  return text;
}

describe("a header's controls from 768 px", () => {
  test("the search field is 192 px, or 256 px with wide, for a placeholder that names several fields", () => {
    const field = (wide: boolean, label: string) => (
      <HeaderSearch label={label} onChange={() => undefined} placeholder="" value="" wide={wide} />
    );
    mount(
      <>
        {field(false, "Narrow")}
        {field(true, "Wide")}
      </>
    );
    const widthOf = (name: string) =>
      [
        ...(screen.getByRole("searchbox", { name }).closest("[data-slot=input-group]")?.classList ??
          []),
      ].filter((token) => token.startsWith("w-"));
    expect(widthOf("Narrow")).toEqual(["w-48"]);
    expect(widthOf("Wide")).toEqual(["w-64"]);
  });

  test("a header button shows its glyph then its words, 28 px", () => {
    mount(<Header />);
    const filter = screen.getByRole("button", { name: "Filter" });
    expect(filter.getAttribute("data-size")).toBe("sm");
    expect(filter.hasAttribute("data-hit-area")).toBe(true);
    expect(seen(filter)).toBe("Filter");
  });

  test("the search field is 28 px in the row, and / focuses it", () => {
    mount(<Header />);
    const box = field();
    expect(box?.closest("[data-slot=input-group]")?.getAttribute("data-size")).toBe("sm");
    expect(screen.queryByRole("button", { name: "Search agents" })).toBeNull();
    settle(() => {
      expect(focusPageSearchBox()).toBe(true);
    });
    expect(document.activeElement).toBe(box);
  });
});

describe("a header's controls below 768 px", () => {
  test("the row shows the title and 28 px glyphs, the words left to a screen reader", () => {
    setWidth(390);
    mount(<Header />);
    expect(field()).toBeNull();
    const end = header().querySelector("[data-slot=button]")?.parentElement as HTMLElement;
    expect(seen(end)).toBe("4 weeks");
    const sizes = [...end.querySelectorAll("[data-slot=button]")].map((button) =>
      button.getAttribute("data-size")
    );
    expect(sizes).toEqual(["icon-sm", "icon-sm", "sm"]);
    for (const button of end.querySelectorAll("[data-slot=button]")) {
      expect(button.hasAttribute("data-hit-area")).toBe(true);
    }
    expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Window: 4 weeks" })).toBeTruthy();
    expect(seen(header())).toBe("Agents4 weeks");
  });

  test("the glyph opens the field over the header row, focused; Escape closes it to the glyph, its words kept", async () => {
    setWidth(390);
    mount(<Header />);
    expect(glyph().getAttribute("data-variant")).toBe("ghost");
    await userEvent.click(glyph());
    const box = field();
    expect(box?.closest("[data-slot=header-search]")?.closest("header")).toBe(header());
    expect(document.activeElement).toBe(box);
    expect(glyph().getAttribute("aria-expanded")).toBe("true");
    await userEvent.type(box as HTMLElement, "rover");
    expect(screen.getByRole("status").textContent).toBe("rover");
    await userEvent.keyboard("{Escape}");
    expect(field()).toBeNull();
    expect(document.activeElement).toBe(glyph());
    expect(glyph().getAttribute("aria-expanded")).toBe("false");
    expect(glyph().getAttribute("data-variant")).toBe("secondary");
    await userEvent.click(glyph());
    expect(field()?.value).toBe("rover");
  });

  test("/ opens the field, while it shows / focuses it, and once it closes / opens it again", async () => {
    setWidth(390);
    mount(<Header />);
    settle(() => {
      expect(focusPageSearchBox()).toBe(true);
    });
    const box = field();
    expect(document.activeElement).toBe(box);
    const close = screen.getByRole("button", { name: "Close search" });
    settle(() => close.focus());
    expect(field()).toBe(box);
    settle(() => {
      expect(focusPageSearchBox()).toBe(true);
    });
    expect(document.activeElement).toBe(box);
    await userEvent.keyboard("{Escape}");
    expect(field()).toBeNull();
    settle(() => {
      expect(focusPageSearchBox()).toBe(true);
    });
    expect(document.activeElement).toBe(field());
  });

  test("its close button closes the field, and so does the focus leaving it", async () => {
    setWidth(390);
    mount(<Header words="rover" />);
    await userEvent.click(glyph());
    await userEvent.click(screen.getByRole("button", { name: "Close search" }));
    expect(field()).toBeNull();
    expect(document.activeElement).toBe(glyph());
    await userEvent.click(glyph());
    await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
    expect(field()).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("rover");
  });
});
