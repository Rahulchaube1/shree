import { sql } from 'drizzle-orm';
import { text, integer, sqliteTable } from 'drizzle-orm/sqlite-core';
import { Block } from '../types';
import { SearchSources } from '../agents/search/types';

export const messages = sqliteTable('messages', {
  id: integer('id').primaryKey(),
  messageId: text('messageId').notNull(),
  chatId: text('chatId').notNull(),
  backendId: text('backendId').notNull(),
  query: text('query').notNull(),
  createdAt: text('createdAt').notNull(),
  responseBlocks: text('responseBlocks', { mode: 'json' })
    .$type<Block[]>()
    .default(sql`'[]'`),
  status: text({ enum: ['answering', 'completed', 'error'] }).default(
    'answering',
  ),
});

interface DBFile {
  name: string;
  fileId: string;
}

export const chats = sqliteTable('chats', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  createdAt: text('createdAt').notNull(),
  sources: text('sources', {
    mode: 'json',
  })
    .$type<SearchSources[]>()
    .default(sql`'[]'`),
  files: text('files', { mode: 'json' })
    .$type<DBFile[]>()
    .default(sql`'[]'`),
});

export const spaces = sqliteTable('spaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  instructions: text('instructions').notNull().default(''),
  icon: text('icon').notNull().default('sparkles'),
  pinnedUrls: text('pinnedUrls', { mode: 'json' })
    .$type<string[]>()
    .default(sql`'[]'`),
  createdAt: text('createdAt').notNull(),
});

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  frequency: text('frequency').notNull().default('daily'),
  sources: text('sources', { mode: 'json' })
    .$type<string[]>()
    .default(sql`'["web"]'`),
  enabled: integer('enabled').notNull().default(1),
  lastRunAt: text('lastRunAt'),
  lastResult: text('lastResult'),
  lastSources: text('lastSources', { mode: 'json' })
    .$type<Array<{ title: string; url: string }>>()
    .default(sql`'[]'`),
  createdAt: text('createdAt').notNull(),
});

export const pages = sqliteTable('pages', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  coverImage: text('coverImage').notNull().default(''),
  content: text('content').notNull().default(''),
  sources: text('sources', { mode: 'json' })
    .$type<Array<{ title: string; url: string; content?: string }>>()
    .default(sql`'[]'`),
  sourceChatId: text('sourceChatId'),
  createdAt: text('createdAt').notNull(),
  updatedAt: text('updatedAt').notNull(),
});

export const studioAssets = sqliteTable('studio_assets', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // 'image' | 'video' | 'lab'
  prompt: text('prompt').notNull(),
  style: text('style').notNull().default(''),
  aspectRatio: text('aspectRatio').notNull().default('16:9'),
  assetUrl: text('assetUrl').notNull().default(''),
  thumbnailUrl: text('thumbnailUrl').notNull().default(''),
  code: text('code').notNull().default(''),
  metadata: text('metadata', { mode: 'json' })
    .$type<Record<string, any>>()
    .default(sql`'{}'`),
  createdAt: text('createdAt').notNull(),
});
