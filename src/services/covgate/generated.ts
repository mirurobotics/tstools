const LEADING_COMMENTS = /\s*(?:#!.*|\/\/.*|\/\*[^]*?\*\/)/gy;
const GENERATED_HEADER =
  /^(?:\uFEFF|\s*\n)?\/\/ Code generated .* DO NOT EDIT\.$/;

export function isGenerated(text: string): boolean {
  const comments = [...text.matchAll(LEADING_COMMENTS)];
  return comments.some(([comment]) => GENERATED_HEADER.test(comment));
}
