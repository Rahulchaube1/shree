import {randomUUID} from 'node:crypto';
import mammoth from 'mammoth';
import type BaseEmbedding from '../models/base/embedding';
import {workspaceStore} from '@/lib/account/service';
import {splitText} from '../utils/splitText';
type StoredFile = {id:string; name:string; chunks:{content:string;embedding:number[]}[]};
export class InvalidUpload extends Error {}
export default class UploadManager {
  constructor(private params:{embeddingModel:BaseEmbedding<any>}) {}
  static async getFile(id:string) { return (await workspaceStore()).get<StoredFile>('uploads',id); }
  async processFiles(files:File[]) {
    const results=[];
    for(const file of files) {
      if(file.size>3_500_000) throw new InvalidUpload('Use a document smaller than 3.5 MB.');
      const buffer=Buffer.from(await file.arrayBuffer());
      let text:string;
      if(file.type==='text/plain' || /\.txt$/i.test(file.name)) text=buffer.toString('utf8');
      else if((file.type==='application/pdf' || /\.pdf$/i.test(file.name))) {
        const {PDFParse}=await import('pdf-parse');
        const parser=new PDFParse({data:new Uint8Array(buffer)});
        try { text=(await parser.getText()).text; } finally { await parser.destroy(); }
      } else if(file.name.toLowerCase().endsWith('.docx')) text=(await mammoth.extractRawText({buffer})).value;
      else throw new InvalidUpload('Use a PDF, DOCX, or plain text document.');
      if(!text.trim() || text.length>150000) throw new InvalidUpload('Use a document containing 1–150,000 characters of text.');
      const id=randomUUID(), parts=splitText(text,512,128);
      const vectors=await this.params.embeddingModel.embedText(parts);
      if(vectors.length!==parts.length) throw new Error('The embedding provider could not index this file.');
      const record={id,name:file.name,chunks:parts.map((content,i)=>({content,embedding:vectors[i]}))};
      await (await workspaceStore()).create('uploads',id,record);
      results.push({fileId:id,fileName:file.name,fileExtension:file.name.split('.').pop()});
    }
    return results;
  }
}
