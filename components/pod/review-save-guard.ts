// Shared with the export flow so it never reads older review decisions while saves are pending.
let pending = 0
let failed = false
let installed = false
export function beginReviewSave() {
  pending++
  if (!installed && typeof window !== 'undefined') {
    installed = true
    window.addEventListener('beforeunload', e => { if (pending || failed) { e.preventDefault(); e.returnValue = '' } })
  }
}
export function endReviewSave(error: boolean) { pending = Math.max(0,pending-1); if(error) failed = true }
export function clearReviewErrors() { if (!pending) failed = false }
export function reviewSaveProblem() { return pending ? '筛查结果仍在保存，请等待保存完成再继续。' : failed ? '有筛查标记未保存，请返回快速筛图刷新并检查后再继续。' : '' }
