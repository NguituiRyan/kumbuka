import { TextLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="py-20">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-accent">404</p>
      <h1 className="mt-2 text-3xl font-semibold">Kumbuka doesn&apos;t remember this page.</h1>
      <p className="mt-3 text-muted">
        <TextLink href="/">Back to the results</TextLink>
      </p>
    </div>
  );
}
