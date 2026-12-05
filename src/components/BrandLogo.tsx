import Image from "next/image";

export function BrandLogo({ size = 28 }: { size?: number }) {
  return (
    <Image
      src="/images/paidreply-logo-original.png"
      alt=""
      width={size}
      height={size}
      sizes={`${size}px`}
      unoptimized
      style={{ width: size, height: size, flexShrink: 0, objectFit: "contain", borderRadius: "22%" }}
    />
  );
}
