import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * 站内链接：关闭 Next.js 预取（prefetch）。
 *
 * GitHub Pages 静态导出下，Next 的预取会请求 `__next.xxx.__PAGE__.txt` 这类 RSC 文件，
 * 而纯静态主机上导出的文件布局与之不一致，会 404 并在控制台报错；
 * 本站页面都是静态且体积很小，关闭预取不影响体验。
 */
export function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
