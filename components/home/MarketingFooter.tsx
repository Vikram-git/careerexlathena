import { HOME_FOOTER_HTML } from "@/content/home-footer";

export function MarketingFooter() {
  return (
    <div
      className="exa-home"
      dangerouslySetInnerHTML={{ __html: HOME_FOOTER_HTML }}
    />
  );
}
