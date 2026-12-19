import { expect, test } from "@playwright/test";
import { scValToNative } from "@stellar/stellar-sdk";
import { buildReflectorAssetScVal } from "../../apps/web/lib/fx/reflector-adapter";

test.describe("Reflector live adapter asset encoding", () => {
  test("encodes fiat currency symbols as Soroban Symbols for the Reflector Fiat FX contract", () => {
    const usd = buildReflectorAssetScVal("usd");
    expect(scValToNative(usd)).toEqual(["Other", "USD"]);
    expect(usd.switch().name).toBe("scvVec");

    const eur = buildReflectorAssetScVal("eur");
    expect(scValToNative(eur)).toEqual(["Other", "EUR"]);
  });

  test("encodes Stellar contract addresses as the Stellar asset variant", () => {
    const assetContract = "CAWH4XMRQL7AJZCXEJVRHHMT6Y7ZPFCQCSKLIFJL3AVIQNC5TSVWKQOR";
    expect(scValToNative(buildReflectorAssetScVal(assetContract))).toEqual([
      "Stellar",
      assetContract,
    ]);
  });
});
