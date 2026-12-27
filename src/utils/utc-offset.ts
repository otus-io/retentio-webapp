/** Cookie that tells the server the browser's time zone */
export const UTC_OFFSET_COOKIE = 'utc_offset'

/** Browser time zone in minutes east of UTC, as the API's `utc_offset` */
export const browserUtcOffset = () => 0 - new Date().getTimezoneOffset()
