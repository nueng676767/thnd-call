const {app,BrowserWindow}=require('electron');
app.whenReady().then(()=>{const w=new BrowserWindow({width:420,height:760,autoHideMenuBar:true});w.loadFile('www/index.html')});
app.on('window-all-closed',()=>app.quit());
