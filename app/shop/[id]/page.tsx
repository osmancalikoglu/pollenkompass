import ProductDetailClient from "@/components/ProductDetailClient";

export default async function ProductDetailPage({ params }: PageProps<"/shop/[id]">) {
  const { id } = await params;
  return <ProductDetailClient productId={id} />;
}
