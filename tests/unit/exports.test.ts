import { describe, it, expect } from "vitest";
import { escapeHTML, subtitles } from "../../src/features/export/files";
import { mergeSegments } from "../../src/core/ai/client";
import { time, size } from "../../src/utils/format";
describe("text exports and overlap", () => {
  it("escapes untrusted transcript content for HTML export", () =>
    expect(escapeHTML("<script>\"&'</script>")).toBe(
      "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;",
    ));
  it("formats actual segment timestamps for SRT and VTT", () => {
    const segments = [
      { id: "a", text: "Ahoj --> svět", start: 61.125, end: 64.5 },
    ];
    expect(subtitles(segments, "srt")).toContain(
      "00:01:01,125 --> 00:01:04,500",
    );
    expect(subtitles(segments, "vtt")).toMatch(/^WEBVTT\n\n1\n00:01:01.125/);
    expect(subtitles(segments, "srt")).toContain("Ahoj → svět");
  });
  it("removes an identical repeated overlap without discarding new content", () => {
    const a = { id: "1", text: "Domluveno.", start: 20, end: 26 };
    const result = mergeSegments(
      [a],
      [
        { ...a, id: "2", start: 24 },
        { id: "3", text: "Další bod.", start: 26, end: 30 },
      ],
    );
    expect(result.map((s) => s.text)).toEqual(["Domluveno.", "Další bod."]);
  });
  it("formats duration over one hour and storage sizes", () => {
    expect(time(3661)).toBe("01:01:01");
    expect(size(1024 ** 3)).toBe("1.00 GB");
  });
});
