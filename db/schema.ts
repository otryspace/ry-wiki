import {sqliteTable, text, integer} from 'drizzle-orm/sqlite-core'

export const settings = sqliteTable('settings',{
  id: integer('id').primaryKey(),
  owner: text('owner').notNull(),
  samples: integer('samples',{mode:'boolean'}).notNull().default(true),
  profile: text('profile').notNull().default('{}')
})
export const posts = sqliteTable('posts',{
  id:text('id').primaryKey(),
  type:text('type').notNull(),
  cover:integer('cover').notNull().default(0),
  title:text('title').notNull(),
  summary:text('summary').notNull(),
  body:text('body').notNull(),
  url:text('url').notNull(),
  published:integer('published',{mode:'boolean'}).notNull(),
  updated:integer('updated').notNull()
})
