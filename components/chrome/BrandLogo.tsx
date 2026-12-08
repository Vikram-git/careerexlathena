import Image from "next/image";

type BrandLogoProps = {
  className?: string;
  /** Prefer light lockup on dark UI (header/footer/hero). */
  onDark?: boolean;
  priority?: boolean;
  width?: number;
  height?: number;
};

/**
 * Official ExlAthena lockup.
 * - onDark: white “Exl” + gradient Athena (exlathena-logo-dark.png)
 * - light surfaces: dark “Exl” lockup (exlathena-logo.png)
 */
export function BrandLogo({
  className,
  onDark = true,
  priority = false,
  width = 250,
  height = 37,
}: BrandLogoProps) {
  return (
    <Image
      src={onDark ? "/brand/exlathena-logo-dark.png" : "/brand/exlathena-logo.png"}
      alt="ExlAthena"
      width={width}
      height={height}
      className={className}
      priority={priority}
    />
  );
}
