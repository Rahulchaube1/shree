import type BaseEmbedding from '../models/base/embedding';
import UploadManager from './manager';
import { passages } from './retrieve';
export default class UploadStore {
  constructor(
    private params: { embeddingModel?: BaseEmbedding<any>; fileIds: string[] },
  ) {}
  static async files(ids: string[]) {
    return Promise.all(
      [...new Set(ids)].map(async (id) => {
        const file = await UploadManager.getFile(id);
        if (!file) throw new Error('Attachment is unavailable.');
        return file;
      }),
    );
  }
  async query(queries: string[], limit: number) {
    return passages(
      await UploadStore.files(this.params.fileIds),
      queries,
      limit,
    );
  }
  static async getFileData(ids: string[]) {
    return (await UploadStore.files(ids)).map((f) => ({
      fileName: f.name,
      initialContent: f.chunks
        .slice(0, 3)
        .map((c) => c.content)
        .join('\n'),
    }));
  }
}
