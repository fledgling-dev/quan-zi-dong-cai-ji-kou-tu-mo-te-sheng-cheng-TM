const {app,dialog}=require('electron'),p=require('path')
app.setPath('userData',p.join(app.getPath('appData'),'爆款图案采集器'))
if(!app.requestSingleInstanceLock())app.quit()
else{
 const base={dir:process.resourcesPath,version:app.getVersion()},home=app.getPath('userData')
 const {manager}=require('./updates.cjs')
 const current=manager(home,base,base).boot()
 global.mtRelease={...current,updates:manager(home,base,current)}
 if(current.rollback)app.whenReady().then(()=>dialog.showErrorBox('MT 已回退','上次更新未能正常启动，已恢复可用版本。'))
 try{
 if(current.id)require(p.join(current.dir,'app.asar','src','main.js'))
 else require('./main.js')
 }catch(e){
 if(!current.id)throw e
 app.relaunch();app.exit(1)
 }
}
