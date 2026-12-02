export const maxFileBytes = 25 * 1024 * 1024;
export const partBytes = 1_900_000;
export const maxDocuments = 40;
export const maxText = 480_000;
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
