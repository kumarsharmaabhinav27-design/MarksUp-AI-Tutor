import React from "react";

function parseMarkdown(text: string) {
  let html = text
    // Bold
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    // Italic
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    // Code blocks
    .replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>")
    // Inline code
    .replace(/`(.*?)`/g, "<code>$1</code>")
    // Paragraphs (double newline)
    .replace(/\n\n/g, "</p><p>")
    // Single newlines
    .replace(/\n/g, "<br />")
    // Lists (simple dash)
    .replace(/^- (.*)$/gm, "<li>$1</li>");

  // Wrap lists
  if (html.includes("<li>")) {
    html = html.replace(/(<li>.*<\/li>)/s, "<ul>$1</ul>");
  }

  return `<p>${html}</p>`;
}

export function Markdown({ content, className }: { content: string; className?: string }) {
  const html = parseMarkdown(content);
  return (
    <div
      className={`prose prose-orange dark:prose-invert max-w-none ${className || ""}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
