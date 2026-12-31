/**
 * Known-answer probes for the lexical prefilter, using the experiment 001/002
 * story: the FOX and NPR accounts of the Maine nomination must survive the
 * prefilter; unrelated pairs and same-outlet pairs must not reach the model.
 */
import { describe, expect, it } from "vitest"
import type { Item } from "@eto-press/platform/normalize"
import {
  candidatePairs,
  capTokens,
  crossOutletPairCount,
  funnelAnomaly
} from "../src/prefilter.js"

let nextId = 1
const item = (outlet: string, title: string, summary = ""): Item => ({
  id: nextId++,
  outlet,
  side: "test",
  kind: "news",
  title,
  summary,
  link: `https://example.com/${nextId}`,
  publishedAt: new Date("2026-07-25T12:00:00Z")
})

const maineFox = item(
  "FOX News",
  "Maine Democrats crown Troy Jackson as Platner replacement as fresh scrutiny clouds Senate reset"
)
const maineNpr = item(
  "NPR",
  "Democrats in Maine formally nominate Troy Jackson as their new candidate for U.S. Senate"
)
const vegasBuffet = item(
  "FOX News",
  "Bargain buffet refuses to die while luxury dining takes over Vegas"
)
const wildfires = item(
  "BBC",
  "More than 250,000 flee wildfires in France and Spain"
)

describe("capTokens", () => {
  it("keeps proper nouns, drops stopwords", () => {
    const toks = capTokens(maineNpr)
    expect(toks).toContain("Maine")
    expect(toks).toContain("Troy")
    expect(toks).toContain("Jackson")
    expect(toks).not.toContain("The")
    expect(toks).not.toContain("What")
  })
})

describe("candidatePairs", () => {
  it("passes the Maine pair to the model", () => {
    const pairs = candidatePairs([maineFox, maineNpr, vegasBuffet, wildfires])
    const match = pairs.find(
      (p) =>
        (p.a === maineFox && p.b === maineNpr) ||
        (p.a === maineNpr && p.b === maineFox)
    )
    expect(match).toBeDefined()
    expect(match!.shared).toContain("Jackson")
  })

  it("never pairs items from the same outlet", () => {
    const pairs = candidatePairs([maineFox, vegasBuffet, maineNpr])
    expect(
      pairs.some((p) => p.a.outlet === p.b.outlet)
    ).toBe(false)
  })

  it("filters unrelated cross-outlet pairs", () => {
    const pairs = candidatePairs([vegasBuffet, wildfires])
    expect(pairs).toHaveLength(0)
  })
})

describe("funnelAnomaly", () => {
  // Real funnels from the flagship's logs: [news, candidates, cross-outlet pairs].
  it.each([
    ["an ordinary morning (2026-12-28)", 708, 5191, 234153],
    ["the election (2026-11-04)", 1055, 24995, 531132],
    ["the election's widest funnel (2026-11-05)", 1620, 65949, 1249264],
    ["the day after (2026-11-06)", 1530, 41437, 1114090],
    ["the strikes on Cuba (2026-12-29)", 874, 25289, 361472],
    ["the strikes, day two (2026-12-30)", 1179, 40298, 658537]
  ])("prints on %s", (_, news, candidates, cross) => {
    expect(funnelAnomaly(news, candidates, cross)).toBeNull()
  })

  it("stops when the prefilter finds nothing", () => {
    expect(funnelAnomaly(708, 0, 234153)).toContain("zero candidate pairs")
    expect(funnelAnomaly(20, 0, 150)).toBeNull()
  })

  it("stops when the prefilter lets most pairs through", () => {
    expect(funnelAnomaly(708, 234153, 234153)).toContain("100.0%")
    expect(funnelAnomaly(708, 40000, 234153)).toContain("17.1%")
  })

  it("lets a small paper through whatever its share", () => {
    expect(funnelAnomaly(40, 700, 700)).toBeNull()
  })

  it("stops on a real corpus whose every item shares two boilerplate words", () => {
    // The failure the tripwire exists for: a feed quirk or a lost stopword
    // puts the same capitalized tokens in every item.
    const items = Array.from({ length: 60 }, (_, i) =>
      item(`Outlet ${i % 12}`, `Morning Edition: story number ${i}`)
    )
    const pairs = candidatePairs(items)
    const cross = crossOutletPairCount(items)
    expect(pairs).toHaveLength(cross)
    expect(funnelAnomaly(items.length, pairs.length, cross)).not.toBeNull()
  })
})
