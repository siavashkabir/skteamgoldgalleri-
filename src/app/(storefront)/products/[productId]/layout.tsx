import StorefrontDefaultLayout from "../../storefront-default-layout";

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return <StorefrontDefaultLayout>{children}</StorefrontDefaultLayout>;
}
