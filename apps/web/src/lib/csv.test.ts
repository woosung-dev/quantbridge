import { describe, expect, it } from "vitest";

import { csvQuote, neutralizeCsvFormula } from "./csv";

describe("csvQuote", () => {
  it("항상 쌍따옴표로 감싸고 내부 따옴표는 두 번 쓴다", () => {
    expect(csvQuote('a"b')).toBe('"a""b"');
  });

  it("콤마·개행은 그대로 감싼다", () => {
    expect(csvQuote("a,b\nc")).toBe('"a,b\nc"');
  });
});

describe("neutralizeCsvFormula", () => {
  it.each([
    ["=1+1", "'=1+1"],
    ["+cmd", "'+cmd"],
    ["-x", "'-x"],
    ["@a", "'@a"],
    ["\tx", "'\tx"],
    ["\rx", "'\rx"],
  ])("수식 시작 문자 %j 앞에 ' 를 붙인다", (input, expected) => {
    expect(neutralizeCsvFormula(input)).toBe(expected);
  });

  it("평범한 문자열과 빈 문자열은 그대로 둔다", () => {
    expect(neutralizeCsvFormula("abc")).toBe("abc");
    expect(neutralizeCsvFormula("a=b")).toBe("a=b");
    expect(neutralizeCsvFormula("")).toBe("");
  });
});
