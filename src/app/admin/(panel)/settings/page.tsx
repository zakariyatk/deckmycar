import { integrationStatuses, readSettings } from "@/lib/db";
import { saveDeliveryZonesAction, saveSettingsAction } from "@/lib/admin/actions";
import {
  Checkbox,
  Field,
  Flash,
  Input,
  PageHeader,
  Panel,
  Pill,
  Table,
  Td,
  Textarea,
  Th,
} from "@/components/admin/ui";
import { Button, Notice } from "@/components/ui/primitives";
import { AlertIcon, CheckIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const settings = await readSettings();
  const integrations = integrationStatuses();

  return (
    <>
      <PageHeader
        title="Settings"
        description="Business details, Qatar delivery charges, payment methods, WhatsApp and language."
      />

      <Flash
        ok={typeof sp.ok === "string" ? sp.ok : undefined}
        err={typeof sp.err === "string" ? sp.err : undefined}
      />

      <div className="space-y-5">
        <Panel
          title="Integrations"
          description="Read from environment variables at runtime. This panel reports what is actually configured — it never claims a connection that does not exist."
        >
          <ul className="space-y-3.5">
            {integrations.map((i) => (
              <li key={i.key} className="flex gap-3">
                <span className="mt-0.5 shrink-0">
                  {i.configured ? (
                    <CheckIcon className="h-[18px] w-[18px] text-ok" />
                  ) : (
                    <AlertIcon className="h-[18px] w-[18px] text-warn" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[13px] text-fg">
                    {i.label}
                    <Pill tone={i.configured ? "ok" : "warn"}>
                      {i.configured ? "Configured" : "Not configured"}
                    </Pill>
                  </p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                    {i.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-line pt-4 text-[12px] leading-relaxed text-faint">
            Credentials are set in <code className="text-muted">.env.local</code>, never
            in the admin, so no secret is ever stored in the database or sent to a
            browser. See <code className="text-muted">.env.example</code> for the full
            list and <code className="text-muted">docs/SETUP.md</code> for the steps.
          </p>
        </Panel>

        <form action={saveSettingsAction}>
          <Panel
            title="Business details"
            description="Used in the footer, structured data and order emails."
            footer={<Button type="submit">Save settings</Button>}
          >
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Business name" htmlFor="businessName">
                  <Input
                    id="businessName"
                    name="businessName"
                    required
                    defaultValue={settings.businessName}
                  />
                </Field>
                <Field
                  label="Registered legal name"
                  htmlFor="legalName"
                  hint="Blank until the company is registered. Do not enter a name you do not hold."
                >
                  <Input
                    id="legalName"
                    name="legalName"
                    defaultValue={settings.legalName ?? ""}
                    placeholder="Not registered yet"
                  />
                </Field>
                <Field label="Support email" htmlFor="supportEmail">
                  <Input
                    id="supportEmail"
                    name="supportEmail"
                    type="email"
                    defaultValue={settings.supportEmail}
                  />
                </Field>
                <Field
                  label="WhatsApp number"
                  htmlFor="whatsappNumber"
                  hint="International digits, e.g. 97433123456. Blank hides the WhatsApp button everywhere rather than linking nowhere."
                >
                  <Input
                    id="whatsappNumber"
                    name="whatsappNumber"
                    inputMode="numeric"
                    defaultValue={settings.whatsappNumber}
                    placeholder="Not set"
                  />
                </Field>
                <Field
                  label="Instagram handle"
                  htmlFor="instagramHandle"
                  hint="Without the @. Blank hides the link."
                >
                  <Input
                    id="instagramHandle"
                    name="instagramHandle"
                    defaultValue={settings.instagramHandle}
                    placeholder="Not set"
                  />
                </Field>
                <Field label="TikTok handle" htmlFor="tiktokHandle" hint="Without the @.">
                  <Input
                    id="tiktokHandle"
                    name="tiktokHandle"
                    defaultValue={settings.tiktokHandle}
                    placeholder="Not set"
                  />
                </Field>
              </div>

              <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                <Field
                  label="Cash-on-delivery fee (QAR)"
                  htmlFor="codFee"
                  hint="0 for no fee."
                >
                  <Input
                    id="codFee"
                    name="codFee"
                    type="number"
                    min="0"
                    step="0.5"
                    defaultValue={settings.codFee}
                    className="no-spinner"
                  />
                </Field>
                <Field
                  label="Free delivery over (QAR)"
                  htmlFor="freeDeliveryThreshold"
                  hint="Leave blank to make no free-delivery promise at all. Only set it once the courier rates actually allow it."
                >
                  <Input
                    id="freeDeliveryThreshold"
                    name="freeDeliveryThreshold"
                    type="number"
                    min="1"
                    step="1"
                    defaultValue={settings.freeDeliveryThreshold ?? ""}
                    placeholder="No free delivery offered"
                    className="no-spinner"
                  />
                </Field>
                <Field
                  label="Tax label"
                  htmlFor="taxLabel"
                  hint="Only shown when tax is switched on."
                >
                  <Input id="taxLabel" name="taxLabel" defaultValue={settings.taxLabel} />
                </Field>
                <Field label="Tax rate (%)" htmlFor="taxRate">
                  <Input
                    id="taxRate"
                    name="taxRate"
                    type="number"
                    min="0"
                    max="50"
                    step="0.1"
                    defaultValue={settings.taxRate}
                    className="no-spinner"
                  />
                </Field>
              </div>

              <div className="space-y-2.5 rounded-xl border border-line-2 bg-ink-2 px-4 py-3.5">
                <Checkbox
                  name="codEnabled"
                  label="Accept cash on delivery"
                  defaultChecked={settings.codEnabled}
                />
                <Checkbox
                  name="taxEnabled"
                  label="Charge tax"
                  hint="Qatar does not currently levy VAT on retail goods. Leave this off unless your accountant says otherwise."
                  defaultChecked={settings.taxEnabled}
                />
                <Checkbox
                  name="demoCatalogue"
                  label="Catalogue is sample data"
                  hint="While this is on, the storefront shows a notice telling visitors the products are samples. Switch it off only once the catalogue is real inventory you can actually supply."
                  defaultChecked={settings.demoCatalogue}
                />
              </div>

              <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                <Field
                  label="Announcement bar (English)"
                  htmlFor="announcements"
                  hint="One per line, up to 6. They rotate. Do not promise anything delivery cannot meet."
                >
                  <Textarea
                    id="announcements"
                    name="announcements"
                    rows={4}
                    defaultValue={settings.announcements.join("\n")}
                  />
                </Field>
                <Field
                  label="Announcement bar (Arabic)"
                  htmlFor="announcementsAr"
                  hint="One per line. Keep the same number of lines as the English list."
                >
                  <Textarea
                    id="announcementsAr"
                    name="announcementsAr"
                    rows={4}
                    dir="rtl"
                    defaultValue={settings.announcementsAr.join("\n")}
                  />
                </Field>
              </div>
            </div>
          </Panel>
        </form>

        <form action={saveDeliveryZonesAction}>
          <Panel
            title="Delivery zones"
            description="The fee a customer is charged is calculated server-side from the area they pick at checkout. Editing a fee here changes what new orders are charged."
            footer={<Button type="submit">Save delivery zones</Button>}
          >
            <Table>
              <thead>
                <tr>
                  <Th>Zone (English)</Th>
                  <Th>Zone (Arabic)</Th>
                  <Th align="end">Fee (QAR)</Th>
                  <Th>Delivery window</Th>
                  <Th>Window (Arabic)</Th>
                </tr>
              </thead>
              <tbody>
                {settings.deliveryZones.map((z) => (
                  <tr key={z.id}>
                    <Td>
                      <input type="hidden" name="zoneId" value={z.id} />
                      <Input name="zoneName" defaultValue={z.name} required />
                    </Td>
                    <Td>
                      <Input name="zoneNameAr" defaultValue={z.nameAr} dir="rtl" />
                    </Td>
                    <Td align="end">
                      <Input
                        name="zoneFee"
                        type="number"
                        min="0"
                        step="0.5"
                        defaultValue={z.feeQar}
                        className="no-spinner text-end"
                      />
                    </Td>
                    <Td>
                      <Input
                        name="zoneEta"
                        defaultValue={z.etaDays}
                        placeholder="e.g. 2–4 weeks"
                        required
                      />
                    </Td>
                    <Td>
                      <Input
                        name="zoneEtaAr"
                        defaultValue={z.etaDaysAr}
                        placeholder="٢–٤ أسابيع"
                        dir="rtl"
                      />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Panel>
        </form>

        <Panel title="Payment methods">
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Cash on delivery</dt>
              <dd>
                <Pill tone={settings.codEnabled ? "ok" : "neutral"}>
                  {settings.codEnabled ? "Accepting" : "Off"}
                </Pill>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Card</dt>
              <dd>
                <Pill tone={settings.cardEnabled ? "ok" : "warn"}>
                  {settings.cardEnabled ? "Accepting" : "Disabled"}
                </Pill>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Apple Pay</dt>
              <dd>
                <Pill tone={settings.applePayEnabled ? "ok" : "warn"}>
                  {settings.applePayEnabled ? "Accepting" : "Disabled"}
                </Pill>
              </dd>
            </div>
          </dl>

          <div className="mt-5">
            <Notice tone="warn" title="Card and Apple Pay cannot be switched on here">
              They stay off until a real payment gateway is connected, and the switch is
              the presence of <code className="text-fg">PAYMENT_*</code> credentials, not
              a toggle in this screen. A toggle would let the store take card details it
              cannot charge. Checkout refuses a card order outright rather than
              pretending to collect payment. For Qatar, look at Tap, MyFatoorah or QPay.
            </Notice>
          </div>
        </Panel>

        <Panel title="Language and currency">
          <dl className="space-y-2.5 text-[13px]">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Currency</dt>
              <dd className="font-display text-fg">
                {settings.currency} — Qatari Riyal
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Country</dt>
              <dd className="font-display text-fg">Qatar ({settings.defaultCountry})</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Phone code</dt>
              <dd className="font-display text-fg">{settings.phoneCountryCode}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">Languages</dt>
              <dd className="font-display text-fg">English (default), Arabic (RTL)</dd>
            </div>
          </dl>
          <p className="mt-4 text-[12px] leading-relaxed text-faint">
            Currency and country are fixed because every price, delivery fee and address
            field in this store is built for Qatar. Changing them would need new tax,
            address and shipping logic, not a setting.
          </p>
        </Panel>
      </div>
    </>
  );
}
