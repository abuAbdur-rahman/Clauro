// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProjectDetail } from "./ProjectDetail";

const base = {
  project: { id: "p1", name: "Alpha" },
  instructions: "Be terse",
  memoryCount: 3,
  contextUsed: "12%",
  onBack: () => {},
};

afterEach(() => {
  cleanup();
});

describe("ProjectDetail", () => {
  it("shows breadcrumb, instructions/memory/context panels", () => {
    render(<ProjectDetail {...base} onBack={() => {}} />);
    expect(screen.getByTestId<HTMLInputElement>("project-title").value).toBe("Alpha");
    expect(screen.getByText(/instructions/i)).toBeDefined();
    expect(screen.getByText(/memory/i)).toBeDefined();
    expect(screen.getByText(/context/i)).toBeDefined();
    expect(screen.getByText("12%")).toBeDefined();
  });

  it("back button fires onBack", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    render(<ProjectDetail {...base} onBack={onBack} />);
    await user.click(screen.getByTestId("project-back"));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("title edit commits on blur via onRename", async () => {
    const user = userEvent.setup();
    const onRename = vi.fn();
    render(<ProjectDetail {...base} onRename={onRename} />);
    const title = screen.getByTestId<HTMLInputElement>("project-title");
    expect(title.value).toBe("Alpha");
    await user.clear(title);
    await user.type(title, "Beta");
    await user.tab();
    expect(onRename).toHaveBeenCalledWith("Beta");
  });

  it("instructions Save is disabled when pristine, fires when dirty", async () => {
    const user = userEvent.setup();
    const onSaveInstructions = vi.fn();
    render(<ProjectDetail {...base} onSaveInstructions={onSaveInstructions} />);
    const save = screen.getByTestId<HTMLButtonElement>("project-instructions-save");
    expect(save.disabled).toBe(true);
    await user.type(screen.getByTestId("project-instructions"), "!");
    expect(save.disabled).toBe(false);
    await user.click(save);
    expect(onSaveInstructions).toHaveBeenCalledWith("Be terse!");
  });

  it("composer starts a chat and lists project chats", async () => {
    const user = userEvent.setup();
    const onStartChat = vi.fn();
    const onOpenChat = vi.fn();
    render(
      <ProjectDetail
        {...base}
        chats={[{ id: "c1", title: "First chat" }]}
        onOpenChat={onOpenChat}
        onStartChat={onStartChat}
      />,
    );
    expect(screen.getByTestId("project-chat-c1")).toBeDefined();
    const send = screen.getByTestId<HTMLButtonElement>("project-composer-send");
    expect(send.disabled).toBe(true);
    await user.type(screen.getByTestId("project-composer"), "Hello project");
    await user.click(send);
    expect(onStartChat).toHaveBeenCalledWith("Hello project");
    await user.click(screen.getByTestId("project-chat-c1"));
    expect(onOpenChat).toHaveBeenCalledWith("c1");
  });

  it("shows empty chats state", () => {
    render(<ProjectDetail {...base} chats={[]} />);
    expect(screen.getByTestId("project-chats-empty").textContent).toBe("No chats yet.");
  });

  it("capacity derives from real file sizes, delete fires", async () => {
    const user = userEvent.setup();
    const onDeleteFile = vi.fn();
    render(
      <ProjectDetail
        {...base}
        files={[
          { name: "a.pdf", sizeBytes: 1024 },
          { name: "b.pdf", sizeBytes: 3072 },
        ]}
        capacityBytes={8192}
        onDeleteFile={onDeleteFile}
      />,
    );
    expect(screen.getByTestId("project-capacity-label").textContent).toBe(
      "50% of project knowledge used",
    );
    expect(screen.getByText("1.0 KB")).toBeDefined();
    expect(screen.getByText("3.0 KB")).toBeDefined();
    await user.click(screen.getByTestId("project-file-delete-0"));
    expect(onDeleteFile).toHaveBeenCalledWith(0);
  });

  it("back is an icon-only chevron button (no text glyph)", () => {
    render(<ProjectDetail {...base} onBack={() => {}} />);
    const back = screen.getByTestId("project-back");
    expect(back.getAttribute("aria-label")).toBe("Back to projects");
    expect(back.textContent.trim()).toBe("");
    expect(back.querySelector("svg")).not.toBeNull();
  });

  it("composer send is an icon button with an accessible label", async () => {
    const user = userEvent.setup();
    render(<ProjectDetail {...base} onStartChat={() => {}} />);
    const send = screen.getByTestId("project-composer-send");
    expect(send.querySelector("svg")).not.toBeNull();
    expect(send.getAttribute("aria-label")).toBe("Start chat");
    await user.type(screen.getByTestId("project-composer"), "Hello");
    expect(send.textContent.trim()).toBe("");
  });

  it("file delete is an icon button (no unicode glyph)", () => {
    render(
      <ProjectDetail
        {...base}
        files={[{ name: "a.pdf", sizeBytes: 1024 }]}
        capacityBytes={2048}
        onDeleteFile={() => {}}
      />,
    );
    const del = screen.getByTestId("project-file-delete-0");
    expect(del.querySelector("svg")).not.toBeNull();
    expect(del.textContent.trim()).toBe("");
  });

  it("hides add-files and row delete when the shell passes no handlers", () => {
    // Wired-or-hidden (UI-GUIDE §7): App has no knowledge-file store or host
    // file-copy command yet, so the affordances must not render at all —
    // a picker that accepts files and drops them is the same lie as the old
    // home onAttach noop.
    render(<ProjectDetail {...base} files={[{ name: "a.pdf", sizeBytes: 1024 }]} />);
    expect(screen.queryByTestId("project-add-files")).toBeNull();
    expect(screen.queryByTestId("project-file-input")).toBeNull();
    expect(screen.queryByTestId("project-file-delete-0")).toBeNull();
    // The listing itself stays: files are still shown read-only.
    expect(screen.getByTestId("project-file-0").textContent).toBe("a.pdf");
  });

  it("an unhandled rename reverts; an unhandled instructions Save is disabled", async () => {
    // No handler = nothing was saved, so the title must snap back instead of
    // looking committed (review 31 #13), and Save must not sit there enabled.
    const user = userEvent.setup();
    render(<ProjectDetail {...base} />);
    const input = screen.getByTestId<HTMLInputElement>("project-title");
    await user.clear(input);
    await user.type(input, "Renamed");
    await user.tab();
    expect(input.value).toBe(base.project.name);
    const save = screen.getByTestId<HTMLButtonElement>("project-instructions-save");
    expect(save.disabled).toBe(true);
  });

  it("labels sample capacity honestly when none is supplied", () => {
    render(<ProjectDetail {...base} files={[]} />);
    expect(screen.getByTestId("project-capacity-label").textContent).toContain("(sample capacity)");
  });

  it("page frame wraps the two-column rhythm (1fr 320px, 20px gap)", () => {
    render(<ProjectDetail {...base} />);
    const cols = screen.getByTestId("project-detail-cols");
    expect(cols.classList.contains("detail-cols")).toBe(true);
    expect(cols.closest(".page-frame")).not.toBeNull();
  });

  it("chats heading leaves more space above than below (html h3 rhythm)", () => {
    render(<ProjectDetail {...base} />);
    expect(screen.getByTestId("project-chats-heading").classList.contains("section-heading")).toBe(
      true,
    );
  });

  it("side panels carry the definite 1px card frame", () => {
    render(<ProjectDetail {...base} files={[]} capacityBytes={2048} />);
    const panels = within(screen.getByLabelText("project context")).getAllByTestId(
      /project-panel-/,
    );
    expect(panels.length).toBeGreaterThan(2);
    for (const panel of panels) expect(panel.classList.contains("side-card")).toBe(true);
  });

  it("chat rows carry the bordered row rhythm", () => {
    render(
      <ProjectDetail {...base} chats={[{ id: "c1", title: "First chat" }]} />,
    );
    expect(screen.getByTestId("project-chat-c1").classList.contains("chat-row")).toBe(true);
  });

  it("empty chats state is a framed panel, not a bare paragraph", () => {
    render(<ProjectDetail {...base} chats={[]} />);
    const empty = screen.getByTestId("project-chats-empty");
    expect(empty.textContent).toBe("No chats yet.");
    expect(empty.closest(".empty-frame")).not.toBeNull();
  });

  it("composer box uses the 1px border token", () => {
    render(<ProjectDetail {...base} />);
    expect(screen.getByTestId("project-composer-box").classList.contains("border-border")).toBe(
      true,
    );
  });
});
