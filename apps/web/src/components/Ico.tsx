/** Iconos de las láminas de diseño (public/img/iconos/*.webp). */
export function Ico({ n, className, alt = "" }: { n: string; className?: string; alt?: string }) {
  return <img src={`./img/iconos/${n}.webp`} alt={alt} className={"vi" + (className ? " " + className : "")} draggable={false} />;
}
