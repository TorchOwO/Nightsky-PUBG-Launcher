const {contextBridge,ipcRenderer}=require('electron')
const api={}
for(const key of ['read','keyGuide','resetKeys','refresh','server','services','save','run','login','logout','help','repository','folder','update','minimize','maximize','close']) {
    api[key]=value=>ipcRenderer.invoke('sky:'+key,value)
}
api.onProgress=fn=>ipcRenderer.on('progress',(_,state)=>fn(state))
api.onMaximize=fn=>ipcRenderer.on('maximized',(_,value)=>fn(value))
contextBridge.exposeInMainWorld('sky',Object.freeze(api))
