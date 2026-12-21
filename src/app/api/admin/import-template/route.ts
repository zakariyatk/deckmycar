import { isAdminRequest } from "@/lib/admin/session";
import { templateCsv } from "@/lib/import/products";

/**
 * The example CSV offered on the import screen. Generated from the same
 * column list the validator uses, so the template can never drift from what
 * the importer actually accepts.
 *
 * Behind the admin session: the template names the private supplier columns.
 */
export async function GET() {
  if (!(await isAdminRequest())) {
    return new Response("Unauthorised", { status: 401 });
  }

  return new Response(templateCsv(), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="deckmycar-products-template.csv"',
      "cache-control": "no-store",
    },
  });
}
