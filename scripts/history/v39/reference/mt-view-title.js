function mtProductNo(row){return row.gallery_no?"商品 #"+row.gallery_no:"商品 临时 #"+row.id}
function mtViewPrint(row){
 if(!row.printOriginal)return
 const box=document.createElement("dialog"),bar=document.createElement("div"),close=document.createElement("button"),pic=document.createElement("img")
 box.style.cssText="margin:auto;padding:12px;border:0;border-radius:12px;width:fit-content;max-width:94vw;max-height:94vh;overflow:auto"
 bar.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:10px"
 bar.textContent=mtProductNo(row)+" · 印花原图"
 box.setAttribute("aria-label",bar.textContent)
 close.type="button";close.textContent="关闭 ×";close.onclick=()=>box.close()
 bar.append(close)
 pic.alt="印花原图";pic.style.cssText="display:block;max-width:88vw;max-height:78vh;object-fit:contain;background:#888;cursor:zoom-in"
 pic.onclick=()=>{const zoom=pic.style.cursor==="zoom-in";pic.style.maxWidth=pic.style.maxHeight=zoom?"none":"";pic.style.maxWidth=zoom?"none":"88vw";pic.style.maxHeight=zoom?"none":"78vh";pic.style.cursor=zoom?"zoom-out":"zoom-in"}
 pic.onerror=()=>pic.replaceWith(document.createTextNode("印花文件读取失败，请检查本机文件。"))
 pic.src="/api/files/"+row.printOriginal.split("/").map(encodeURIComponent).join("/")
 box.append(bar,pic);document.body.append(box)
 box.onclose=()=>box.remove();box.showModal()
}
