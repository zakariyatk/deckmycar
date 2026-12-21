/**
 * Renders a JSON-LD block. Kept as a component so pages can emit structured
 * data without repeating the dangerouslySetInnerHTML boilerplate.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
