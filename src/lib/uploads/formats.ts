export const maxFileBytes = 25 * 1024 * 1024;
export const partBytes = 1_900_000;
export const maxAttachments = 15;
export const maxDocuments = 40;
export const maxText = 480_000;

export type AttachmentKind =
  | 'pdf'
  | 'image'
  | 'doc'
  | 'sheet'
  | 'slide'
  | 'code'
  | 'text'
  | 'file';

export function isImageFileName(name: string): boolean {
  return /\.(?:png|jpe?g|webp|bmp|gif|avif|heic|heif|svg|tiff?)$/i.test(
    name.trim(),
  );
}

export function classifyAttachmentKind(name: string): AttachmentKind {
  const clean = name.replace(/\.ocr\.txt$/i, '').replace(/\.visual\.txt$/i, '');
  const ext = clean.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return 'pdf';
  if (/^(?:png|jpe?g|webp|bmp|gif|avif|heic|heif|svg|tiff?)$/.test(ext))
    return 'image';
  if (/^(?:docx?|odt|rtf|pages)$/.test(ext)) return 'doc';
  if (/^(?:xlsx?|ods|csv|tsv|numbers)$/.test(ext)) return 'sheet';
  if (/^(?:pptx?|odp|key)$/.test(ext)) return 'slide';
  if (
    /^(?:ts|tsx|js|jsx|mjs|cjs|py|java|go|rs|c|cpp|h|hpp|cs|rb|php|swift|kt|sql|sh|bash|zsh|yaml|yml|toml|json|xml|html?|css|scss|graphql|dockerfile|env)$/.test(
      ext,
    )
  )
    return 'code';
  if (/^(?:txt|md|markdown|log|ini|cfg|conf)$/.test(ext)) return 'text';
  return 'file';
}

export function formatAttachmentSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function attachmentName(name: string) {
  return name
    .replace(/\\/g, '/')
    .split('/')
    .filter((s) => s && s !== '.' && s !== '..')
    .map((s) => s.replace(/[\u0000-\u001f\u007f]/g, ''))
    .join('/')
    .slice(-240);
}
export function omitFolderPath(path: string) {
  return path
    .split('/')
    .some(
      (part) =>
        part.startsWith('.') ||
        ['node_modules', '__pycache__', 'dist', 'build', 'vendor'].includes(
          part,
        ),
    );
}
export function attachmentURL(url: string) {
  const match = /^file_id:\/\/([\w-]{1,80})$/.exec(url);
  return match ? '/api/uploads/' + match[1] + '/text' : url;
}
