import { createContentLoader } from 'vitepress';

export default createContentLoader(['it/**/*.md', 'en/**/*.md'], {
  render: true,
  transform(pages) {
    return Object.fromEntries(pages.map(page => [page.url, [...(page.html || '').matchAll(/<h([1-6])\b[^>]*\bid="([^"]+)"/g)]
      .map(match => ({ level: Number(match[1]), id: match[2] }))]));
  }
});
