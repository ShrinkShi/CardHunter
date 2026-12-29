export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // 防止数据中的 "</script>" 等字符提前结束脚本块
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
