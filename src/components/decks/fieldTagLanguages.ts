/**
 * Languages offered as column tags: [tag, English, Chinese, Japanese, native]. Ordered by native speakers,
 * after Ethnologue 2026 as listed on Wikipedia's "List of languages by number of native speakers".
 * Mandarin has one tag per script.
 */
export const FIELD_TAG_LANGUAGES: [tag: string, en: string, zh: string, ja: string, native: string][] = [
  ['zh-cn', 'Chinese (Simplified)', '简体中文', '中国語（簡体字）', '简体中文'],
  ['zh-tw', 'Chinese (Traditional)', '繁体中文', '中国語（繁体字）', '繁體中文'],
  ['es', 'Spanish', '西班牙语', 'スペイン語', 'Español'],
  ['en', 'English', '英语', '英語', 'English'],
  ['hi', 'Hindi', '印地语', 'ヒンディー語', 'हिन्दी'],
  ['pt', 'Portuguese', '葡萄牙语', 'ポルトガル語', 'Português'],
  ['bn', 'Bengali', '孟加拉语', 'ベンガル語', 'বাংলা'],
  ['pa', 'Punjabi', '旁遮普语', 'パンジャブ語', 'ਪੰਜਾਬੀ'],
  ['ru', 'Russian', '俄语', 'ロシア語', 'Русский'],
  ['ja', 'Japanese', '日语', '日本語', '日本語'],
  ['tr', 'Turkish', '土耳其语', 'トルコ語', 'Türkçe'],
  ['vi', 'Vietnamese', '越南语', 'ベトナム語', 'Tiếng Việt'],
  ['yue', 'Cantonese', '粤语', '広東語', '粵語'],
  ['arz', 'Egyptian Arabic', '埃及阿拉伯语', 'エジプト・アラビア語', 'مصرى'],
  ['wuu', 'Wu Chinese', '吴语', '呉語', '吴语'],
  ['mr', 'Marathi', '马拉地语', 'マラーティー語', 'मराठी'],
  ['te', 'Telugu', '泰卢固语', 'テルグ語', 'తెలుగు'],
  ['ko', 'Korean', '韩语', '韓国語', '한국어'],
  ['ta', 'Tamil', '泰米尔语', 'タミル語', 'தமிழ்'],
  ['ur', 'Urdu', '乌尔都语', 'ウルドゥー語', 'اردو'],
  ['id', 'Indonesian', '印尼语', 'インドネシア語', 'Bahasa Indonesia'],
  ['de', 'German', '德语', 'ドイツ語', 'Deutsch'],
  ['fr', 'French', '法语', 'フランス語', 'Français'],
  ['jv', 'Javanese', '爪哇语', 'ジャワ語', 'Basa Jawa'],
  ['fa', 'Persian', '波斯语', 'ペルシア語', 'فارسی'],
  ['it', 'Italian', '意大利语', 'イタリア語', 'Italiano'],
  ['ha', 'Hausa', '豪萨语', 'ハウサ語', 'Hausa'],
  ['gu', 'Gujarati', '古吉拉特语', 'グジャラート語', 'ગુજરાતી'],
  ['apc', 'Levantine Arabic', '黎凡特阿拉伯语', 'レバント・アラビア語', 'شامي'],
  ['bho', 'Bhojpuri', '博杰普尔语', 'ボージュプリー語', 'भोजपुरी'],
]

/** How many are listed before searching. */
export const TOP_FIELD_TAG_COUNT = 11

/** "Japanese · 日本語", or one name when the app language already uses the native one. */
export function languageLabel([, en, zh, ja, native]: typeof FIELD_TAG_LANGUAGES[number], locale: string) {
  const name = locale === 'zh' ? zh : locale === 'ja' ? ja : en
  return name === native ? name : `${name} · ${native}`
}

/** The name of a tag in `locale`, or the tag itself when the list has none. */
export function fieldTagName(tag: string, locale: string) {
  const language = FIELD_TAG_LANGUAGES.find(([code]) => code === tag)
  return language ? languageLabel(language, locale) : tag
}
