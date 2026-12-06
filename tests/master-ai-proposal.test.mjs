import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeMasterAiProposals } from "../src/lib/master-ai-proposal.ts";

test("a missing assistant proposal keeps the existing preview draft", () => {
  const current = { tenant: { theme: { primary: "#227744" } } };
  assert.deepEqual(mergeMasterAiProposals(current, null), current);
});

test("partial theme refinements preserve unchanged theme and storefront copy fields", () => {
  const current = {
    tenant: {
      theme: {
        primary: "#227744",
        background: "#f4f7f3",
        copy: { heroTitle: "آرامش در کنار شما", footer: "با ما تماس بگیرید" },
      },
      description: "توضیح قبلی",
    },
    categories: [{ operation: "rename", id: "cat-1", name: "مشاوره" }],
  };
  const incoming = {
    tenant: { theme: { primary: "#3b8060", background: "#f8faf7", copy: { heroTitle: "آرامش و همراهی" } } },
  };

  assert.deepEqual(mergeMasterAiProposals(current, incoming), {
    tenant: {
      theme: {
        primary: "#3b8060",
        background: "#f8faf7",
        copy: { heroTitle: "آرامش و همراهی", footer: "با ما تماس بگیرید" },
      },
      description: "توضیح قبلی",
    },
    categories: current.categories,
  });
});
