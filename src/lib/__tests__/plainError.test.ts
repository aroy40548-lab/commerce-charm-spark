import { describe, expect, it } from "vitest";
import { addressSchema } from "@/lib/checkout.functions";
import { addressProblem } from "@/components/AddressForm";
import { plainMessage } from "@/lib/plainError";

const good = { full_name: "Riya Das", phone: "9876543210", address1: "12 Park Street", address2: "", city: "Kolkata", state: "West Bengal", pincode: "700016", country: "India" };
describe("messages people can read", () => {
  it("shows our sentence, never JSON", () => {
    const r = addressSchema.safeParse({ ...good, address1: "x" });
    expect(plainMessage(r.error!.message)).toBe("Enter your address");
    expect(plainMessage('[{"code":"too_small","minimum":3,"message":"Too small: expected string to have >=3 characters"}]')).toMatch(/check it/);
    for (const m of ["That code isn't valid.", "[hello]", "", '[{"a":1}]']) expect(plainMessage(m)).toBeNull();
  });
  it("the form and the server agree on every field", () => {
    const tries: Record<string, string[]> = { full_name: ["", "R", "Ri"], phone: ["", "98765", "+91 9876543210", "+919876543210", "5876543210", "98765432101"], address1: ["", "  ", "x", "12A"], city: ["", "K", "Ka"], state: ["", "W", "WB"], pincode: ["", "70001", "700016", "7000166"] };
    for (const [k, list] of Object.entries(tries)) for (const v of list)
      expect([k, v, addressProblem(k as "city", v) === ""]).toEqual([k, v, addressSchema.safeParse({ ...good, [k]: v }).success]);
  });
});
