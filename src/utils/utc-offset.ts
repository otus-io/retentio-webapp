/** Cookie that tells the server the browser's time zone */
export const UTC_OFFSET_COOKIE = 'utc_offset'

/** Browser time zone in minutes east of UTC, as the API's `utc_offset` */
export const browserUtcOffset = () => 0 - new Date().getTimezoneOffset()

/** Calendar day (`YYYY-MM-DD`) right now at a UTC offset */
export const dayAtOffset = (utcOffset: number) => new Date(Date.now() + utcOffset * 60_000).toISOString().slice(0, 10)
