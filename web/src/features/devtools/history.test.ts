import { describe, expect, it } from "vitest"
import { historyToConsole } from "./history"

describe("historyToConsole", () => {
  it("restores the body without duplicating the stored request line", () => {
    expect(historyToConsole({
      method: "POST",
      path: "logs/_search",
      request: "POST /logs/_search\n{\n  \"query\": { \"match_all\": {} }\n}",
    })).toBe('POST logs/_search\n{\n  "query": { "match_all": {} }\n}')
  })

  it("restores requests without a body", () => {
    expect(historyToConsole({
      method: "GET",
      path: "_cluster/health",
      request: "GET /_cluster/health",
    })).toBe("GET _cluster/health")
  })
})
