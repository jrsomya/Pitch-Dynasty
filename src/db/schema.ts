import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Manager'),
  photoUrl: text('photo_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  roomCode: text('room_code').notNull().unique(),
  name: text('name').notNull(),
  hostUid: text('host_uid').notNull(),
  status: text('status').notNull().default('LOBBY'), // LOBBY | ACTIVE | PAUSED
  version: integer('version').notNull().default(1),
  currentMatchweek: integer('current_matchweek').notNull().default(1),
  totalMatchweeks: integer('total_matchweeks').notNull().default(10),
  leagueConfigJson: jsonb('league_config_json').notNull(),
  fixturesJson: jsonb('fixtures_json').notNull(),
  marketPoolJson: jsonb('market_pool_json').notNull(),
  tradeOffersJson: jsonb('trade_offers_json').notNull(),
  maverickFeedJson: jsonb('maverick_feed_json').notNull(),
  seasonHistoryJson: jsonb('season_history_json').notNull(),
  rivalryHistoryJson: jsonb('rivalry_history_json').notNull(),
  lastSeasonSummaryJson: jsonb('last_season_summary_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const roomPlayers = pgTable(
  'room_players',
  {
    id: serial('id').primaryKey(),
    roomCode: text('room_code')
      .notNull()
      .references(() => rooms.roomCode, { onDelete: 'cascade' }),
    userUid: text('user_uid').notNull(),
    displayName: text('display_name').notNull(),
    photoUrl: text('photo_url').notNull().default(''),
    brotherSlot: integer('brother_slot').notNull(), // 1, 2, or 3
    clubId: text('club_id').notNull(),
    online: boolean('online').notNull().default(true),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('room_players_room_uid_idx').on(table.roomCode, table.userUid),
    uniqueIndex('room_players_room_slot_idx').on(table.roomCode, table.brotherSlot),
  ]
);

export const clubs = pgTable(
  'clubs',
  {
    id: serial('id').primaryKey(),
    roomCode: text('room_code')
      .notNull()
      .references(() => rooms.roomCode, { onDelete: 'cascade' }),
    clubId: text('club_id').notNull(),
    ownerUid: text('owner_uid').notNull().default(''),
    isHuman: boolean('is_human').notNull().default(false),
    brotherSlot: integer('brother_slot'),
    name: text('name').notNull(),
    shortCode: text('short_code').notNull(),
    publicStatsJson: jsonb('public_stats_json').notNull(),
    privateStateJson: jsonb('private_state_json').notNull(),
    version: integer('version').notNull().default(1),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('clubs_room_club_idx').on(table.roomCode, table.clubId)]
);

export const clubActionsLog = pgTable('club_actions_log', {
  id: serial('id').primaryKey(),
  roomCode: text('room_code').notNull(),
  clubId: text('club_id').notNull(),
  actorUid: text('actor_uid').notNull(),
  actionType: text('action_type').notNull(),
  payloadJson: jsonb('payload_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const roomsRelations = relations(rooms, ({ many }) => ({
  players: many(roomPlayers),
  clubs: many(clubs),
}));

export const roomPlayersRelations = relations(roomPlayers, ({ one }) => ({
  room: one(rooms, {
    fields: [roomPlayers.roomCode],
    references: [rooms.roomCode],
  }),
}));

export const clubsRelations = relations(clubs, ({ one }) => ({
  room: one(rooms, {
    fields: [clubs.roomCode],
    references: [rooms.roomCode],
  }),
}));
