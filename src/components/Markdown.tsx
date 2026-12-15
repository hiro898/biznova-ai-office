import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * AI の出力を安全に表示する（SPEC §8）。
 * react-markdown は生の HTML を描画しない（rehype-raw を使わない）。
 * リンクは http(s) / mailto だけ許し、別タブで開く。画像は読み込まない。
 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url) => (/^(https?:|mailto:)/i.test(url) ? url : "")}
        components={{
          a: ({ href, children }) =>
            href ? (
              <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          img: ({ alt }) => <span className="text-sub">[画像：{alt || "なし"}]</span>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
