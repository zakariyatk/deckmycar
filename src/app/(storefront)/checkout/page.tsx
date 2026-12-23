"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLocale, useSettings, useStore } from "@/components/providers";
import { useCartProducts } from "@/components/cart/use-cart-products";
import { ProductImage } from "@/components/product/product-art";
import {
  Button,
  EmptyState,
  Notice,
  Skeleton,
  buttonClass,
  cx,
} from "@/components/ui/primitives";
import { AlertIcon, CartIcon, CheckIcon, InfoIcon, ShieldIcon } from "@/components/ui/icons";
import { money } from "@/lib/format";
import { computeTotals } from "@/lib/cart-math";
import { QATAR_AREAS, zoneEta, zoneForArea } from "@/lib/settings";
import { rememberOrder } from "@/lib/order-history";
import type { DiscountCode, PaymentMethod } from "@/lib/types";
import { appPath } from "@/lib/base-path";

interface FormState {
  fullName: string;
  phone: string;
  email: string;
  area: string;
  zone: string;
  street: string;
  building: string;
  unit: string;
  instructions: string;
}

const EMPTY_FORM: FormState = {
  fullName: "",
  phone: "",
  email: "",
  area: "",
  zone: "",
  street: "",
  building: "",
  unit: "",
  instructions: "",
};

const DRAFT_KEY = "dmc.checkout.v1";

/** Reads the saved address draft, or null if there isn't a usable one. */
function readDraft(): Partial<FormState> | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Partial<FormState>) : null;
  } catch {
    return null;
  }
}

export default function CheckoutPage() {
  const { locale, dict } = useLocale();
  const settings = useSettings();
  const { ready, clearCart } = useStore();
  const { lines, loading } = useCartProducts();
  const router = useRouter();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [payment, setPayment] = useState<PaymentMethod>("cod");
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | "form", string>>>({});
  const [submitting, setSubmitting] = useState(false);

  const [codeInput, setCodeInput] = useState("");
  const [discount, setDiscount] = useState<DiscountCode | null>(null);
  const [codeError, setCodeError] = useState("");
  const [codeChecking, setCodeChecking] = useState(false);

  // Restore a half-filled address so a reload doesn't cost the customer
  // their typing. Reading it during the first render, rather than from an
  // effect, means the fields are never briefly blank — and because the
  // inputs only exist once `ready` is true, there is nothing for the server
  // render to disagree with.
  const [draftRestored, setDraftRestored] = useState(false);
  if (ready && !draftRestored) {
    setDraftRestored(true);
    const draft = readDraft();
    if (draft) setForm({ ...EMPTY_FORM, ...draft });
  }

  useEffect(() => {
    if (!draftRestored) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // Storage full or blocked. Checkout still works, the draft just isn't kept.
    }
  }, [form, draftRestored]);

  const zone = useMemo(
    () => (form.area ? zoneForArea(form.area, settings) : null),
    [form.area, settings],
  );

  const totals = computeTotals({
    lines,
    settings,
    deliveryFee: zone ? zone.feeQar : null,
    paymentMethod: payment,
    discount,
  });

  function set<K extends keyof FormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  }

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.fullName.trim().length < 2) next.fullName = dict.checkout.required;
    if (!/^(\+?974)?\s?[3567]\d{3}\s?\d{4}$/.test(form.phone.replace(/\s/g, ""))) {
      next.phone = dict.checkout.invalidPhone;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      next.email = dict.checkout.invalidEmail;
    }
    if (!form.area) next.area = dict.checkout.required;
    if (!/^\d{1,3}$/.test(form.zone.trim())) next.zone = dict.checkout.required;
    if (!form.street.trim()) next.street = dict.checkout.required;
    if (!form.building.trim()) next.building = dict.checkout.required;

    setErrors(next);
    if (Object.keys(next).length > 0) {
      // Move focus to the first problem so the error isn't missed off-screen.
      const firstKey = Object.keys(next)[0];
      document.getElementById(`field-${firstKey}`)?.focus();
      return false;
    }
    return true;
  }

  async function applyCode() {
    const code = codeInput.trim();
    if (!code) return;
    setCodeChecking(true);
    setCodeError("");
    try {
      const res = await fetch(appPath("/api/discount"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: totals.subtotal }),
      });
      const body = (await res.json()) as { ok: boolean; discount?: DiscountCode; error?: string };
      if (!res.ok || !body.ok || !body.discount) {
        setDiscount(null);
        setCodeError(body.error ?? dict.common.error);
        return;
      }
      setDiscount(body.discount);
      setCodeInput("");
    } catch {
      setCodeError(dict.common.error);
    } finally {
      setCodeChecking(false);
    }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    setErrors({});
    try {
      const res = await fetch(appPath("/api/orders"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          address: {
            fullName: form.fullName,
            phone: form.phone,
            email: form.email,
            area: form.area,
            zone: form.zone,
            street: form.street,
            building: form.building,
            unit: form.unit,
            instructions: form.instructions,
          },
          paymentMethod: payment,
          discountCode: discount?.code ?? null,
        }),
      });

      const body = (await res.json()) as {
        ok: boolean;
        id?: string;
        reference?: string;
        error?: string;
        field?: string;
      };

      if (!res.ok || !body.ok || !body.id) {
        if (body.field) {
          setErrors({ [body.field as keyof FormState]: body.error });
        } else {
          setErrors({ form: body.error ?? dict.common.error });
        }
        return;
      }

      rememberOrder({ id: body.id, reference: body.reference ?? "" });
      clearCart();
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      router.push(`/order/${body.id}?placed=1`);
    } catch {
      setErrors({ form: dict.common.error });
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready || loading) {
    return (
      <div className="shell py-12">
        <Skeleton className="mb-8 h-10 w-56" />
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Skeleton className="h-[520px] w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="shell py-16">
        <h1 className="mb-8 text-[clamp(1.75rem,4vw,2.5rem)]">{dict.checkout.title}</h1>
        <EmptyState
          icon={<CartIcon width={22} height={22} />}
          title={dict.cart.empty}
          body={dict.cart.emptyBody}
          action={
            <Link href="/shop" className={buttonClass("primary", "md")}>
              {dict.cart.continueShopping}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="shell py-10 lg:py-14">
      <h1 className="mb-8 text-[clamp(1.75rem,4vw,2.5rem)]">{dict.checkout.title}</h1>

      <form
        onSubmit={placeOrder}
        noValidate
        className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14"
      >
        <div className="space-y-8">
          {/* --- Contact --- */}
          <Fieldset title={dict.checkout.contact} step={1}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="field-fullName"
                label={dict.checkout.fullName}
                value={form.fullName}
                onChange={(v) => set("fullName", v)}
                error={errors.fullName}
                autoComplete="name"
                required
              />
              <PhoneField
                value={form.phone}
                onChange={(v) => set("phone", v)}
                error={errors.phone}
                label={dict.checkout.mobile}
                code={settings.phoneCountryCode}
              />
              <Field
                id="field-email"
                label={dict.checkout.email}
                value={form.email}
                onChange={(v) => set("email", v)}
                error={errors.email}
                type="email"
                autoComplete="email"
                inputMode="email"
                className="sm:col-span-2"
                required
              />
            </div>
          </Fieldset>

          {/* --- Address --- */}
          <Fieldset title={dict.checkout.deliveryAddress} step={2}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-[12.5px] text-muted">
                  {dict.checkout.area} <Req />
                </span>
                <select
                  id="field-area"
                  value={form.area}
                  onChange={(e) => set("area", e.target.value)}
                  className={cx(
                    "h-12 w-full rounded-xl border bg-ink-2 px-4 text-[14px] text-fg",
                    "focus:outline-none",
                    errors.area ? "border-bad" : "border-line-2 focus:border-gold",
                  )}
                  aria-invalid={Boolean(errors.area)}
                >
                  <option value="">—</option>
                  {QATAR_AREAS.map((a) => (
                    <option key={a} value={a} className="bg-ink-2">
                      {a}
                    </option>
                  ))}
                </select>
                {errors.area ? <FieldError>{errors.area}</FieldError> : null}
              </label>

              <Field
                id="field-zone"
                label={dict.checkout.zone}
                value={form.zone}
                onChange={(v) => set("zone", v.replace(/\D/g, "").slice(0, 3))}
                error={errors.zone}
                inputMode="numeric"
                placeholder="63"
                required
              />
              <Field
                id="field-street"
                label={dict.checkout.street}
                value={form.street}
                onChange={(v) => set("street", v)}
                error={errors.street}
                placeholder="840"
                required
              />
              <Field
                id="field-building"
                label={dict.checkout.building}
                value={form.building}
                onChange={(v) => set("building", v)}
                error={errors.building}
                placeholder="12"
                required
              />
              <Field
                id="field-unit"
                label={dict.checkout.unit}
                value={form.unit}
                onChange={(v) => set("unit", v)}
              />

              <label className="sm:col-span-2">
                <span className="mb-1.5 block text-[12.5px] text-muted">
                  {dict.checkout.instructions}
                </span>
                <textarea
                  id="field-instructions"
                  value={form.instructions}
                  onChange={(e) => set("instructions", e.target.value.slice(0, 400))}
                  rows={3}
                  placeholder={dict.checkout.instructionsHint}
                  className="w-full resize-y rounded-xl border border-line-2 bg-ink-2 px-4 py-3 text-[14px] text-fg placeholder:text-faint focus:border-gold focus:outline-none"
                />
              </label>
            </div>

            {zone ? (
              <p className="mt-4 flex items-center gap-2 text-[12.5px] text-muted">
                <CheckIcon width={15} height={15} className="text-ok" />
                {locale === "ar" ? zone.nameAr : zone.name} · {zoneEta(zone, locale)} ·{" "}
                <span className="text-gold">{money(zone.feeQar, locale)}</span>
              </p>
            ) : null}

            {zone ? (
              <p className="mt-1.5 text-[12px] leading-relaxed text-faint">
                {dict.checkout.shipsFromSupplier}
              </p>
            ) : null}
          </Fieldset>

          {/* --- Payment --- */}
          <Fieldset title={dict.checkout.paymentMethod} step={3}>
            <div className="space-y-2.5">
              {settings.codEnabled ? (
                <PaymentOption
                  checked={payment === "cod"}
                  onSelect={() => setPayment("cod")}
                  title={dict.checkout.cod}
                  body={dict.checkout.codBody}
                  trailing={
                    settings.codFee > 0 ? `+${money(settings.codFee, locale)}` : undefined
                  }
                />
              ) : null}

              {/* Card and Apple Pay are shown as planned, but disabled and
                  labelled honestly until a real gateway is connected. */}
              <PaymentOption
                checked={false}
                disabled
                title={dict.checkout.card}
                body={dict.checkout.cardBody}
                trailing={dict.checkout.unavailable}
              />
              <PaymentOption
                checked={false}
                disabled
                title={dict.checkout.applePay}
                body={dict.checkout.cardBody}
                trailing={dict.checkout.unavailable}
              />
            </div>

            {!settings.cardEnabled ? (
              <div className="mt-4">
                <Notice tone="info" icon={<InfoIcon width={16} height={16} />}>
                  {dict.checkout.gatewayPending}
                </Notice>
              </div>
            ) : null}
          </Fieldset>
        </div>

        {/* --- Summary --- */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[14px] border border-line bg-card p-5">
            <h2 className="mb-4 font-display text-[12px] uppercase tracking-[0.16em] text-gold">
              {dict.checkout.orderSummary}
            </h2>

            <ul className="mb-5 space-y-3">
              {lines.map((l) => {
                const name =
                  locale === "ar" ? l.product.nameAr || l.product.name : l.product.name;
                return (
                  <li key={l.product.id} className="flex items-center gap-3">
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-ink-2">
                      <ProductImage
                        images={l.product.images}
                        name={name}
                        slug={l.product.slug}
                        category={l.product.category}
                        sizes="48px"
                      />
                      <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 font-display text-[10px] font-bold text-ink">
                        {l.quantity}
                      </span>
                    </div>
                    <p className="min-w-0 flex-1 truncate text-[13px]">{name}</p>
                    <p className="shrink-0 font-display text-[13px]">
                      {money(l.lineTotal, locale)}
                    </p>
                  </li>
                );
              })}
            </ul>

            {/* Discount. This is a plain block rather than a nested <form>,
                which is invalid HTML inside the checkout form. */}
            <div className="mb-5">
              {discount ? (
                <div className="flex items-center justify-between rounded-lg border border-ok/30 bg-ok/[0.07] px-3 py-2.5">
                  <span className="font-display text-[12px] uppercase tracking-wide text-ok">
                    {discount.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDiscount(null)}
                    className="text-[12px] text-muted transition-colors hover:text-bad"
                  >
                    {dict.cart.remove}
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      value={codeInput}
                      onChange={(e) => {
                        setCodeInput(e.target.value.toUpperCase());
                        setCodeError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          // Enter applies the code; it must not submit the
                          // order that this input sits inside.
                          e.preventDefault();
                          void applyCode();
                        }
                      }}
                      placeholder={dict.checkout.discountCode}
                      aria-label={dict.checkout.discountCode}
                      className="h-10 min-w-0 flex-1 rounded-lg border border-line-2 bg-ink-2 px-3 text-[13px] uppercase text-fg placeholder:normal-case placeholder:text-faint focus:border-gold focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void applyCode()}
                      disabled={codeChecking || !codeInput.trim()}
                      className="h-10 shrink-0 rounded-lg border border-line-2 px-4 font-display text-[11px] uppercase tracking-[0.1em] text-muted transition-colors hover:border-gold hover:text-gold disabled:opacity-40"
                    >
                      {dict.checkout.apply}
                    </button>
                  </div>
                  {codeError ? <FieldError>{codeError}</FieldError> : null}
                </>
              )}
            </div>

            <dl className="space-y-2.5 text-[14px]">
              <SummaryRow label={dict.cart.subtotal} value={money(totals.subtotal, locale)} />
              {totals.discount > 0 ? (
                <SummaryRow
                  label={dict.cart.discount}
                  value={`− ${money(totals.discount, locale)}`}
                  tone="ok"
                />
              ) : null}
              <SummaryRow
                label={dict.cart.delivery}
                value={
                  !zone
                    ? dict.cart.deliveryAtCheckout
                    : totals.deliveryFee === 0
                      ? locale === "ar"
                        ? "مجاناً"
                        : "Free"
                      : money(totals.deliveryFee, locale)
                }
                tone={zone && totals.deliveryFee === 0 ? "ok" : undefined}
              />
              {totals.codFee > 0 ? (
                <SummaryRow label={dict.cart.codFee} value={money(totals.codFee, locale)} />
              ) : null}
              {settings.taxEnabled ? (
                <SummaryRow label={settings.taxLabel} value={money(totals.tax, locale)} />
              ) : null}
            </dl>

            <div className="my-4 h-px bg-line" />

            <div className="flex items-baseline justify-between">
              <span className="font-display text-[13px] uppercase tracking-[0.12em]">
                {dict.cart.total}
              </span>
              <span className="font-display text-xl font-semibold">
                {money(totals.total, locale)}
              </span>
            </div>

            {errors.form ? (
              <div className="mt-4">
                <Notice tone="warn" icon={<AlertIcon width={16} height={16} />}>
                  {errors.form}
                </Notice>
              </div>
            ) : null}

            <Button type="submit" size="lg" disabled={submitting} className="mt-5 w-full">
              {submitting ? dict.checkout.placing : dict.checkout.placeOrder}
            </Button>

            <p className="mt-3 flex items-start gap-2 text-[11.5px] leading-relaxed text-faint">
              <ShieldIcon width={14} height={14} className="mt-px shrink-0" />
              {dict.checkout.agree}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function Fieldset({
  title,
  step,
  children,
}: {
  title: string;
  step: number;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="rounded-[14px] border border-line bg-card p-5 sm:p-6">
      <legend className="flex items-center gap-2.5 px-1">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold font-display text-[11px] font-bold text-ink">
          {step}
        </span>
        <span className="font-display text-[12px] uppercase tracking-[0.14em]">{title}</span>
      </legend>
      <div className="mt-5">{children}</div>
    </fieldset>
  );
}

function Req() {
  return <span className="text-gold">*</span>;
}

function FieldError({ children }: { children: React.ReactNode }) {
  return <p className="mt-1.5 text-[12px] text-bad">{children}</p>;
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  placeholder,
  autoComplete,
  inputMode,
  className,
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "email" | "tel";
  className?: string;
  required?: boolean;
}) {
  return (
    <label className={className}>
      <span className="mb-1.5 block text-[12.5px] text-muted">
        {label} {required ? <Req /> : null}
      </span>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={Boolean(error)}
        className={cx(
          "h-12 w-full rounded-xl border bg-ink-2 px-4 text-[14px] text-fg",
          "placeholder:text-faint focus:outline-none",
          error ? "border-bad" : "border-line-2 focus:border-gold",
        )}
      />
      {error ? <FieldError>{error}</FieldError> : null}
    </label>
  );
}

function PhoneField({
  value,
  onChange,
  error,
  label,
  code,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  label: string;
  code: string;
}) {
  return (
    <label>
      <span className="mb-1.5 block text-[12.5px] text-muted">
        {label} <Req />
      </span>
      <div
        className={cx(
          "flex h-12 items-center overflow-hidden rounded-xl border bg-ink-2",
          error ? "border-bad" : "border-line-2 focus-within:border-gold",
        )}
      >
        {/* Qatar is the default and only country we deliver to, so the code
            is fixed rather than a dropdown nobody needs to touch. */}
        <span className="flex h-full items-center border-e border-line-2 px-3.5 font-display text-[13px] text-muted">
          {code}
        </span>
        <input
          id="field-phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d\s]/g, "").slice(0, 11))}
          placeholder="3312 3456"
          aria-invalid={Boolean(error)}
          className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[14px] text-fg placeholder:text-faint focus:outline-none"
        />
      </div>
      {error ? <FieldError>{error}</FieldError> : null}
    </label>
  );
}

function PaymentOption({
  checked,
  disabled,
  onSelect,
  title,
  body,
  trailing,
}: {
  checked: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  title: string;
  body: string;
  trailing?: string;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
        disabled
          ? "cursor-not-allowed border-line bg-ink-2/40 opacity-60"
          : checked
            ? "border-gold bg-gold/[0.06]"
            : "border-line-2 hover:border-line-2 hover:bg-card-2",
      )}
    >
      <input
        type="radio"
        name="payment"
        checked={checked}
        disabled={disabled}
        onChange={() => onSelect?.()}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={cx(
          "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border",
          checked ? "border-gold" : "border-line-2",
        )}
      >
        {checked ? <span className="h-2.5 w-2.5 rounded-full bg-gold" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] text-fg">{title}</span>
        <span className="mt-0.5 block text-[12.5px] leading-relaxed text-muted">{body}</span>
      </span>
      {trailing ? (
        <span className="shrink-0 font-display text-[11px] uppercase tracking-wide text-faint">
          {trailing}
        </span>
      ) : null}
    </label>
  );
}

function SummaryRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "ok";
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={tone === "ok" ? "text-ok" : "text-fg"}>{value}</dd>
    </div>
  );
}
