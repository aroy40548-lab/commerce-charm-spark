export type AddressInput = {
  full_name: string; phone: string; address1: string; address2: string;
  city: string; state: string; pincode: string; country: string;
};

export const EMPTY_ADDRESS: AddressInput = {
  full_name: "", phone: "", address1: "", address2: "", city: "", state: "", pincode: "", country: "India",
};

const inputCls = "min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-base outline-none focus:border-foreground sm:text-sm";

const FIELDS = [
  ["full_name", "Full name"], ["phone", "Phone (10 digits)"], ["address1", "House no., street, area"],
  ["address2", "Landmark (optional)"], ["city", "City"], ["state", "State"], ["pincode", "PIN code"],
] as const;

/** What is wrong with one field, "" when it is fine. The same rules as addressSchema on the server. */
export function addressProblem(k: keyof AddressInput, value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (k === "full_name" && v.length < 2) return "Enter your full name";
  if (k === "phone" && !/^(\+91[\s-]?)?[6-9]\d{9}$/.test(v)) return "Enter a 10-digit Indian mobile number";
  if (k === "address1" && v.length < 3) return "Enter your full address: house number and street";
  if (k === "city" && v.length < 2) return "Enter your city";
  if (k === "state" && v.length < 2) return "Enter your state";
  if (k === "pincode" && !/^\d{6}$/.test(v)) return "PIN code must be 6 digits";
  return "";
}

export function AddressFields({ value, onChange }: { value: AddressInput; onChange: (v: AddressInput) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {FIELDS.map(([k, label]) => (
        <input
          key={k}
          // The browser stops at this field, scrolls to it and says this.
          ref={(el) => el?.setCustomValidity(addressProblem(k, value[k]))}
          required={k !== "address2"}
          placeholder={label}
          aria-label={label}
          inputMode={k === "phone" || k === "pincode" ? "numeric" : undefined}
          value={value[k] ?? ""}
          onChange={(e) => onChange({ ...value, [k]: e.target.value })}
          className={`${inputCls} ${k === "address1" ? "sm:col-span-2" : ""}`}
        />
      ))}
    </div>
  );
}

export function formatAddress(a: Partial<AddressInput>) {
  return [a.address1, a.address2, a.city, a.state, a.pincode].filter(Boolean).join(", ");
}
