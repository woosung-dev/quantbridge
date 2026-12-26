// BE 가 문자열로 직렬화한 Decimal 응답 값을 유한한 number 로 바꾸는 zod 스키마.
import * as z from "@/lib/zod";

export const decimalString = z.string().transform((s, ctx) => {
  const n = Number.parseFloat(s);
  if (!Number.isFinite(n)) {
    ctx.addIssue({
      code: "custom",
      message: `non-finite decimal string: ${s}`,
    });
    return z.NEVER;
  }
  return n;
});
