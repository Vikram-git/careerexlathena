declare module "*.css";
declare module "*.module.css" {
  const classes: { readonly [key: string]: string };
  export default classes;
}
declare module "aos/dist/aos.css";
declare module "slick-carousel/slick/slick.css";
declare module "slick-carousel/slick/slick-theme.css";
