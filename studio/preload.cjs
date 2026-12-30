const {contextBridge,ipcRenderer,webUtils}=require('electron')
const actions=['info','options','models','account','projects','manage','load','importFiles','motionPacks','bridge','response','updates','generate','persist','speech','proxy','alignAudio','suggest','cancelRequest','save','restore','begin','frame','end','reveal']
contextBridge.exposeInMainWorld('cut',{
 ...Object.fromEntries(actions.map(a=>[a,(...args)=>ipcRenderer.invoke(a,...args)])),
 request:fn=>ipcRenderer.on('request',(_,p)=>fn(p)),
 progress:fn=>ipcRenderer.on('progress',(_,p)=>fn(p)),
 path:file=>webUtils.getPathForFile(file)
})
