import { describe, expect, it } from "vitest";

import { csvQuote } from "./csv";

describe("csvQuote", () => {
  it("항상 쌍따옴표로 감싸고 내부 따옴표는 두 번 쓴다", () => {
    expect(csvQuote('a"b')).toBe('"a""b"');
  });

  it("콤마·개행은 그대로 감싼다", () => {
    expect(csvQuote("a,b\nc")).toBe('"a,b\nc"');
  });
});
