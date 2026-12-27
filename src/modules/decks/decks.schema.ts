import type { Tag } from '@/modules/tags/tags.schema'
import z from 'zod'
import { textKey } from '@/utils/string'

/**
 * 卡组
 */
export interface Deck {
  /**
   * 卡组ID
   */
  id: string;
  /**
   * 卡组名称
   */
  name: string;
  /**
   * 所有者
   */
  owner: string;
  /**
   * 字段列表
   */
  fields: string[];
  /**
   * 每列的匹配标签（与 fields 等长，空字符串表示未标记）
   */
  field_tags?: string[];
  /**
   * 卡组简介（导入卡组为作者的简介）
   */
  description?: string;
  /**
   * 评分
   */
  rate: number;
  /**
   * 统计信息
   *
   * 统计信息是实时计算的。对于刚创建的空卡组，所有值都为 0。
   * 添加词条后，cards_count 和 unseen_cards 会增加。
   * 随着复习的进行，reviewed_cards 会增长，unseen_cards 会减少。
   *
   * 默认每词条一张卡（见 模板：默认与兄弟卡）。
   * 若需为某词条再增加一张卡（如反向卡），请调用 POST /api/decks/{id}/card，
   * body 传 {"fact_id": "<factId>", "template": [[1], [0]]}。
   * 若该 template 已存在则返回 400。
   *
   * 客户端计算学习进度百分比：reviewed_cards / cards_count * 100。
   */
  stats: Stats;
  /**
   * 创建时间
   */
  created_at: string;
  /**
   * 更新时间
   */
  updated_at: string;
  /**
   * tags
   */
  tags: Tag[];
  /**
   * private（默认）或 public。发布后决定谁可导入
   */
  visibility?: 'public' | 'private';
  /**
   * 最新已发布快照版本。0 = 从未发布。
   */
  published_version: number
  /**
   * 作者源卡组 ID（12 位）。
   */
  source_deck_id?: string
  /**
   * 钉住的快照版本，用于读取词条/媒体。
   */
  source_version?: number
  /**
   * 创建导入时的 ISO 8601 时间戳。
   */
  imported_at?: string
}

interface Stats {
  /**
   * 卡片总数 - 卡组中的卡片总数
   */
  cards_count: number;
  /**
   * 词条总数 - 卡组中的词条总数
   */
  facts_count: number;
  /**
   * 未学习卡片 - 从未复习过的新卡片数量
   */
  unseen_cards: number;
  /**
   * 已学习卡片 - 已学习过至少一次的卡片数量
   */
  reviewed_cards: number;
  /**
   * 已记住卡片 - 已隐藏或间隔不少于 28 天的卡片数量
   */
  remembered_cards?: number;
  /**
   * 待复习卡片 - 当前待复习的卡片数量（due_date <= 当前时间）
   */
  due_cards: number;
  /**
   * 已隐藏卡片 - 被用户隐藏的卡片数量
   */
  hidden_cards: number;
  /**
   * 今日新增卡片 - 今天添加的卡片数量（从午夜开始计算）
   */
  new_cards_today: number;
  /**
   * 上次复习时间 - 最近一次复习的 Unix 时间戳（未复习过则为 0）
   */
  last_reviewed_at: number;
  /** 累计复习次数 */
  total_reviews?: number;
  /** 今日复习次数（按请求的 utc_offset 划分日期） */
  total_reviews_today?: number;
}

interface Meta {
  /**
   * 总数 - 当前用户拥有的卡组总数
   */
  total: string;
  /**
   * 消息 - 状态信息
   */
  msg: string;
}

/**
 * 创建或更新卡组请求 DTO
 */
export const crateOrUpdateDeckSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name must be at most 100 characters'),
  fields: z.array(z.string().min(1, 'Field cannot be empty')).min(2, 'At least 2 fields are required')
    .refine((fields) => new Set(fields.map(textKey)).size === fields.length, 'Field names must be unique'),
  field_tags: z.union([
    z.string().transform((v) => [v]),
    z.array(z.string()),
  ]).optional(),
  rate: z.coerce.number().min(1, 'Rate must be at least 1').max(1000, 'Rate must be at most 1000'),
  tag_ids: z.union([
    z.string().transform((v) => [v]),
    z.array(z.string()),
  ]).optional(),
  default_tag_ids: z.union([
    z.string().transform((v) => [v]),
    z.array(z.string()),
  ]).optional(),
}).refine((deck) => !deck.field_tags || deck.field_tags.length === deck.fields.length, {
  path: ['field_tags'],
  message: 'Field tags must match the fields',
})

/**
 * An update whose tags and column count match what the form was opened with
 * leaves `field_tags` out, so a form opened earlier cannot overwrite tags saved
 * from another session. `saved_field_tags` (one hidden input per column) is
 * consumed here either way.
 */
export function dropUnchangedFieldTags(data: Record<string, unknown>) {
  const list = (v: unknown) => (v == null ? [] : Array.isArray(v) ? v : [v]).map((t) => String(t).trim().toLowerCase())
  const saved = list(data.saved_field_tags)
  delete data.saved_field_tags
  const next = list(data.field_tags)
  // A vector that does not fit the columns is left for the schema to refuse.
  const fits = data.fields == null || [data.fields].flat().length === next.length
  if (fits && next.length === saved.length && next.every((t, i) => t === saved[i])) delete data.field_tags
}

/**
 * 创建或更新卡组请求 DTO
 */
export type CreateOrUpdateDeckDTO = z.infer<typeof crateOrUpdateDeckSchema>

const deckTagIdsSchema = z.union([
  z.string().transform((v) => [v]),
  z.array(z.string()),
]).optional()

/**
 * 导入卡组仅允许通过卡组 PATCH 修改 rate；标签由独立关联接口处理。
 */
export const updateImportedDeckSchema = z.object({
  rate: z.coerce.number().min(1, 'Rate must be at least 1').max(1000, 'Rate must be at most 1000'),
  tag_ids: deckTagIdsSchema,
  default_tag_ids: deckTagIdsSchema,
})

export type UpdateImportedDeckFormDTO = z.infer<typeof updateImportedDeckSchema>
export type UpdateImportedDeckDTO = Pick<UpdateImportedDeckFormDTO, 'rate'>

/**
 * 创建或更新卡组响应 DTO
 */
export type CreateOrUpdateDeckResponseDTO = BaseApiResult<{ deck_id: string }>

/**
 * 删除卡组
 */
export type DeleteDeckResponseDTO = BaseApiResult<{ deck_id: string }>

/**
 * 单个卡组
 */
export type DeckResponseDTO = BaseApiResult<Deck>

/**
 * 获取卡组列表的响应 DTO
 */
export type DecksListResponseDTO = BaseApiResult<{ decks: Deck[] }, Meta>
