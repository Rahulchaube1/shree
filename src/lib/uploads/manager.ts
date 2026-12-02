import { randomUUID } from 'node:crypto';
import { workspaceStore } from '@/lib/account/service';
import { splitText } from '../utils/splitText';
import { attachmentName, maxFileBytes, maxText } from './formats';
import { extractText, InvalidUpload } from './extract';
export { InvalidUpload };
export type StoredFile = {
  id: string;
  name: string;
  chunks: { content: string; embedding?: number[] }[];
};
export default class UploadManager {
  static async getFile(id: string) {
    return (await workspaceStore()).get<StoredFile>('uploads', id);
  }
  static async save(bytes: Buffer, name: string, id: string = randomUUID()) {
    name = attachmentName(name);
    if (!name || !bytes.length || bytes.length > maxFileBytes)
      throw new InvalidUpload('Choose a nonempty file up to 25 MiB.');
    let text: string;
    try {
      text = await extractText(bytes, name);
    } catch (e) {
      if (e instanceof InvalidUpload) throw e;
      throw new InvalidUpload(
        'The document could not be read. Check whether it is damaged or password-protected.',
      );
    }
    if (!text.trim() || text.length > maxText)
      throw new InvalidUpload(
        'Choose a document containing up to 480,000 characters of readable text.',
      );
    const record: StoredFile = {
      id,
      name,
      chunks: splitText(text, 512, 0).map((content) => ({ content })),
    };
    await (await workspaceStore()).create('uploads', id, record);
    return { fileId: id, fileName: name, fileExtension: name.split('.').pop() };
  }
}
