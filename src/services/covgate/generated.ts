const LEADING_COMMENTS = /^(?:\s|\/\/.*|\/\*[^]*?\*\/)*/;
const GENERATED_LINE = /^\/\/ Code generated .* DO NOT EDIT\.\r?$/m;

export function isGenerated(text: string): boolean {
  const [comments = ""] = LEADING_COMMENTS.exec(text) ?? [];
  return GENERATED_LINE.test(comments);
}
