import Link from "next/link";
import { listCustomers, listOrders } from "@/lib/db";
import { money, formatDate, prettyPhone } from "@/lib/format";
import { PageHeader, Panel, Pill, Table, Td, Th } from "@/components/admin/ui";
import { EmptyState } from "@/components/ui/primitives";
import { UsersIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const [customers, orders] = await Promise.all([listCustomers(), listOrders()]);

  const byEmail = new Map<string, { count: number; spend: number; last: string }>();
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const key = order.address.email.toLowerCase();
    const prev = byEmail.get(key) ?? { count: 0, spend: 0, last: order.createdAt };
    byEmail.set(key, {
      count: prev.count + 1,
      // Delivered only: an order that has not arrived is not money taken.
      spend: prev.spend + (order.status === "delivered" ? order.totals.total : 0),
      last:
        Date.parse(order.createdAt) > Date.parse(prev.last) ? order.createdAt : prev.last,
    });
  }

  return (
    <>
      <PageHeader
        title="Customers"
        description="Built from placed orders. There are no customer accounts yet — checkout is guest-only — so this is one row per email address that has ordered."
      />

      <Panel
        footer={
          <p className="text-[12px] leading-relaxed text-faint">
            Lifetime spend counts delivered orders only. Cancelled orders are excluded
            from both columns.
          </p>
        }
      >
        {customers.length === 0 ? (
          <EmptyState
            icon={<UsersIcon />}
            title="No customers yet"
            body="A customer record is created the first time someone completes checkout."
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Contact</Th>
                <Th>Default area</Th>
                <Th>First order</Th>
                <Th align="end">Orders</Th>
                <Th align="end">Lifetime spend</Th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => {
                const stats = byEmail.get(c.email.toLowerCase());
                return (
                  <tr key={c.id} className="hover:bg-card-2/50">
                    <Td className="max-w-[200px]">
                      <span className="block truncate">{c.fullName}</span>
                      {stats && stats.count > 1 ? (
                        <Pill tone="gold">Repeat</Pill>
                      ) : null}
                    </Td>
                    <Td className="max-w-[220px]">
                      <a
                        href={`tel:+974${c.phone}`}
                        className="block text-[12.5px] text-gold hover:underline"
                      >
                        {prettyPhone(c.phone)}
                      </a>
                      <span className="block truncate text-[11.5px] text-faint">
                        {c.email}
                      </span>
                    </Td>
                    <Td className="text-[12.5px] text-muted">
                      {c.defaultAddress?.area ?? "—"}
                    </Td>
                    <Td className="whitespace-nowrap text-muted">
                      {formatDate(c.createdAt)}
                    </Td>
                    <Td align="end">{stats?.count ?? 0}</Td>
                    <Td align="end" className="whitespace-nowrap">
                      {money(stats?.spend ?? 0)}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>

      <p className="mt-5 text-[12px] leading-relaxed text-faint">
        Customer records hold a name, phone, email and address because an order cannot be
        delivered without them. They are stored in this store only and are not sent
        anywhere else. See{" "}
        <Link href="/privacy-policy" className="text-gold hover:underline">
          the privacy policy
        </Link>
        .
      </p>
    </>
  );
}
