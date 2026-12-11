const PRINT_URL = 'https://www.ipoddy.cn/aiad/batch/my-space?ability=image_2_print'
const PRINT_WORLD = 1001

function isPrintPage(value) {
  try {
    const url = new URL(value)
    return url.origin === 'https://www.ipoddy.cn'
      && url.pathname === '/aiad/batch/my-space'
      && url.searchParams.get('ability') === 'image_2_print'
  } catch {
    return false
  }
}

module.exports = { PRINT_URL, PRINT_WORLD, isPrintPage }
