import { expect, test } from "@playwright/test";

const cleanItems = [
  {
    id: "INV-CLP-001",
    recipientLabel: "Ana Rojas",
    localCurrency: "CLP",
    localAmount: 1200000,
    kycVerified: true,
    taxId: "CL-771234",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-TRY-002",
    recipientLabel: "Emre Yilmaz",
    localCurrency: "TRY",
    localAmount: 42000,
    kycVerified: true,
    taxId: "TR-998812",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
  {
    id: "INV-IDR-003",
    recipientLabel: "Siti Pratama",
    localCurrency: "IDR",
    localAmount: 18500000,
    kycVerified: true,
    taxId: "VERIFIED-ON-FILE",
    milestone: "November remote payroll",
    dueDate: "2026-12-20",
  },
];

test.describe("Reflector FX pricing & solvency API", () => {
  test("quotes CLP/TRY/IDR with exact stroops math and fresh timestamps", async ({ request }) => {
    const response = await request.post("/api/fx/quote", { data: { items: cleanItems } });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.valid).toBe(true);
    expect(body.errors).toEqual([]);
    expect(body.oracle.adapter).toBe("stub-reflector");
    const byId = Object.fromEntries(body.quotes.map((q: { id: string }) => [q.id, q]));
    expect(byId["INV-CLP-001"].amountUsdcStroops).toBe("12600000000");
    expect(byId["INV-CLP-001"].amountUsdc).toBe("1260.0000000");
    expect(byId["INV-CLP-001"].rate).toBe("0.00105");
    expect(byId["INV-TRY-002"].amountUsdcStroops).toBe("12180000000");
    expect(byId["INV-IDR-003"].amountUsdcStroops).toBe("11655000000");
    expect(body.totalUsdcStroops).toBe("36435000000");
    expect(body.totalUsdc).toBe("3643.5000000");
    expect(body.solvency).toEqual({
      balanced: true,
      leafSumStroops: "36435000000",
      fundingTotalStroops: "36435000000",
      differenceStroops: "0",
    });
    const now = Math.floor(Date.now() / 1000);
    for (const quote of body.quotes) {
      expect(Math.abs(now - quote.timestamp)).toBeLessThan(30);
      expect(quote.stale).toBe(false);
    }
  });

  test("blocks stale oracle quotes", async ({ request }) => {
    const response = await request.post("/api/fx/quote", {
      data: {
        items: [
          {
            id: "INV-STALE",
            recipientLabel: "Stale Quote Corp",
            localCurrency: "XST",
            localAmount: 100,
            kycVerified: true,
            taxId: "TX-STALE",
            milestone: "Stale test",
          },
        ],
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.valid).toBe(false);
    expect(body.quotes[0].stale).toBe(true);
    expect(body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "QUOTE_STALE" })]),
    );
  });

  test("blocks unavailable oracle quotes", async ({ request }) => {
    const response = await request.post("/api/fx/quote", {
      data: {
        items: [
          {
            id: "INV-MISSING",
            recipientLabel: "Unsupported Currency",
            localCurrency: "XNA",
            localAmount: 100,
            kycVerified: true,
            taxId: "TX-MISSING",
            milestone: "Missing quote test",
          },
        ],
      },
    });
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.valid).toBe(false);
    expect(body.quotes).toEqual([]);
    expect(body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "QUOTE_UNAVAILABLE" })]),
    );
  });

  test("rejects FX pricing while blocking audit errors remain", async ({ request }) => {
    const response = await request.post("/api/fx/quote", {
      data: {
        items: [
          { ...cleanItems[0], id: "INV-NOKYC", kycVerified: false, taxId: "" },
        ],
      },
    });
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error.code).toBe("BLOCKING_ANOMALIES");
  });

  test("enforces 100% solvency invariant and rejects mismatched funding", async ({ request }) => {
    const ok = await request.post("/api/fx/solvency", {
      data: { items: cleanItems, fundingTotalStroops: "36435000000" },
    });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).solvency.balanced).toBe(true);

    const mismatch = await request.post("/api/fx/solvency", {
      data: { items: cleanItems, fundingTotalStroops: "36434999999" },
    });
    expect(mismatch.status()).toBe(422);
    const body = await mismatch.json();
    expect(body.error.code).toBe("SOLVENCY_MISMATCH");
    expect(body.error.solvency).toMatchObject({
      balanced: false,
      leafSumStroops: "36435000000",
      fundingTotalStroops: "36434999999",
      differenceStroops: "-1",
    });
  });
});
