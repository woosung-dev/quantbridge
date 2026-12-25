// 옵티마이저 탐색 공간 규칙 — 백엔드 ParamSpace._validate_cross_field 와 폼 row 검증이 같은 경계를 써야 한다.

import { describe, expect, it } from "vitest";

import { BayesianRowSchema, GridParameterRowSchema } from "../form-schemas";
import { ParamSpaceSchema } from "../schemas";

const PARAM_SPACE_V2 = {
  schema_version: 2,
  objective_metric: "sharpe_ratio",
  direction: "maximize",
  max_evaluations: 20,
  parameters: { emaPeriod: { kind: "integer", min: 5, max: 10, step: 5 } },
};

describe("ParamSpaceSchema 교차 필드 규칙", () => {
  // 백엔드 범위는 (0, 1] 이다. 0 이면 변이·교차가 아예 일어나지 않는다.
  it.each(["mutation_rate", "crossover_rate"])(
    "%s 는 0 과 1.01 을 거부하고 1 은 허용한다",
    (field) => {
      const parseWithRate = (rate: string) =>
        ParamSpaceSchema.safeParse({ ...PARAM_SPACE_V2, [field]: rate });

      const zero = parseWithRate("0");
      const one = parseWithRate("1");
      const over = parseWithRate("1.01");

      expect(zero.error?.issues.map((issue) => issue.message)).toEqual([
        `${field} must be in (0, 1] (got 0)`,
      ]);
      expect(one.success).toBe(true);
      expect(over.error?.issues.map((issue) => issue.message)).toEqual([
        `${field} must be in (0, 1] (got 1.01)`,
      ]);
    },
  );

  // v2 필드가 모두 null 이어도 bayesian 파라미터 하나만으로 v1 은 막혀야 한다.
  it("bayesian 파라미터는 schema_version 1 에서 거부하고 2 에서 허용한다", () => {
    const body = {
      ...PARAM_SPACE_V2,
      parameters: { emaPeriod: { kind: "bayesian", min: "1", max: "5" } },
      bayesian_n_initial_random: null,
      bayesian_acquisition: null,
      population_size: null,
      n_generations: null,
      mutation_rate: null,
      crossover_rate: null,
      genetic_selection_method: null,
    };

    const v1 = ParamSpaceSchema.safeParse({ ...body, schema_version: 1 });
    const v2 = ParamSpaceSchema.safeParse(body);

    expect(v1.success).toBe(false);
    expect(v1.error?.issues.map((issue) => issue.message)).toContain(
      "schema_version=1 forbids BayesianHyperparamsField; set schema_version=2",
    );
    expect(v2.data?.parameters.emaPeriod?.kind).toBe("bayesian");
  });
});

describe("폼 row 경계 비교", () => {
  // decimal row 의 값은 문자열이다. 사전순으로 비교하면 "9" > "10" 이라 정상 입력이 막힌다.
  it("grid decimal row 는 최소 9 · 최대 10 을 숫자로 비교해 허용한다", () => {
    const row = { var_name: "atrMult", kind: "decimal", min: "9", max: "10", step: "0.5" };

    const result = GridParameterRowSchema.safeParse(row);

    expect(result.success).toBe(true);
    expect(result.data).toEqual(row);
  });

  // log_uniform prior 가 아니어도 log_scale 토글만으로 로그를 취하므로 0 은 정의되지 않는다.
  it("bayesian row 는 uniform prior 라도 log_scale 이면 최소값 0 을 거부한다", () => {
    const result = BayesianRowSchema.safeParse({
      var_name: "atrMult",
      min: "0",
      max: "5",
      prior: "uniform",
      log_scale: true,
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      { path: ["min"], message: "로그 스케일은 최소값이 0보다 커야 합니다." },
    ]);
  });
});
